import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface StaticIssue {
    detector: string;
    impact: string;
    description: string;
}

export class StaticAnalyzer {
    private static isSlitherInstalled: boolean | null = null;
    private static isMythrilInstalled: boolean | null = null;
    private static projectRoot: string = process.cwd(); // Assume backend runs from project root or adjust as needed

    static async isAvailable(): Promise<boolean> {
        if (this.isSlitherInstalled !== null) return this.isSlitherInstalled;
        try {
            // Check specifically in the isolated venv
            await execAsync('./.venv-slither/bin/slither --version', { cwd: '../' }); // Assuming backend is in /backend and venvs are in root
            this.isSlitherInstalled = true;
        } catch (e) {
            // try root relative if we are running from root
            try {
                await execAsync('./.venv-slither/bin/slither --version');
                this.isSlitherInstalled = true;
            } catch (err) {
                console.log('Slither executable not found in .venv-slither. Skipping.');
                this.isSlitherInstalled = false;
            }
        }
        return this.isSlitherInstalled;
    }

    static async runAnalysis(address: string): Promise<StaticIssue[]> {
        if (!(await this.isAvailable())) {
            return [];
        }

        try {
            // Executing from Project Root where .venvs are located
            // Note: We need to figure out the CWD. If backend is running in /backend, we go up one level.
            const cmd = `./.venv-slither/bin/slither ${address} --print json`;
            const { stdout } = await execAsync(cmd, { timeout: 60000, maxBuffer: 1024 * 1024 * 5 });

            const jsonStart = stdout.indexOf('{');
            if (jsonStart === -1) return [];

            const rawJson = stdout.substring(jsonStart);
            const result = JSON.parse(rawJson);

            if (!result.results || !result.results.detectors) return [];

            const issues: StaticIssue[] = result.results.detectors
                .filter((d: any) => d.impact === 'High' || d.impact === 'Critical')
                .map((d: any) => ({
                    detector: d.check,
                    impact: d.impact,
                    description: d.description
                }));

            return issues;

        } catch (error) {
            console.error(`Static analysis failed for ${address}:`, error);
            return [];
        }
    }

    static async isMythrilAvailable(): Promise<boolean> {
        if (this.isMythrilInstalled !== null) return this.isMythrilInstalled;
        try {
            await execAsync('./.venv-mythril/bin/myth version', { cwd: '../' });
            this.isMythrilInstalled = true;
        } catch (e) {
            try {
                await execAsync('./.venv-mythril/bin/myth version');
                this.isMythrilInstalled = true;
            } catch (err) {
                console.log('Mythril executable not found in .venv-mythril. Skipping.');
                this.isMythrilInstalled = false;
            }
        }
        return this.isMythrilInstalled;
    }

    static async runMythril(address: string): Promise<StaticIssue[]> {
        if (!(await this.isMythrilAvailable())) {
            return [];
        }

        try {
            // Use --execution-timeout to prevent hanging
            const cmd = `./.venv-mythril/bin/myth analyze ${address} --execution-timeout 30 -o json`;
            const { stdout } = await execAsync(cmd, { timeout: 90000, maxBuffer: 1024 * 1024 * 5 });

            const jsonStart = stdout.indexOf('{');
            if (jsonStart === -1) return [];

            const rawJson = stdout.substring(jsonStart);
            const result = JSON.parse(rawJson);
            if (!result.issues || !Array.isArray(result.issues)) return [];

            const issues: StaticIssue[] = result.issues
                .filter((i: any) => i.severity === 'High' || i.severity === 'Medium' || i.severity === 'Critical')
                .map((i: any) => ({
                    detector: i.title || i.swcID || 'Mythril Finding',
                    impact: i.severity || 'Unknown',
                    description: i.description || i.details || 'Mythril reported a potential issue.'
                }));

            return issues;
        } catch (error) {
            console.error(`Mythril analysis failed for ${address}:`, error);
            return [];
        }
    }

    static async runMythrilOnBytecode(bytecode: string): Promise<StaticIssue[]> {
        if (!(await this.isMythrilAvailable())) {
            return [];
        }

        try {
            // Mythril can analyze raw bytecode using the -c flag
            // Note: Bytecode must be hex string without '0x' prefix for some versions, but 0x usually fine.
            // We'll strip 0x just to be safe.
            const cleanCode = bytecode.startsWith('0x') ? bytecode.slice(2) : bytecode;

            console.log(`[Mythril] Analyzing bytecode (length: ${cleanCode.length})...`);

            const cmd = `./.venv-mythril/bin/myth analyze -c ${cleanCode} --execution-timeout 30 -o json`;
            const { stdout } = await execAsync(cmd, { timeout: 90000, maxBuffer: 1024 * 1024 * 5 });

            const jsonStart = stdout.indexOf('{');
            if (jsonStart === -1) return [];

            const rawJson = stdout.substring(jsonStart);
            const result = JSON.parse(rawJson);
            if (!result.issues || !Array.isArray(result.issues)) return [];

            const issues: StaticIssue[] = result.issues
                .filter((i: any) => i.severity === 'High' || i.severity === 'Medium' || i.severity === 'Critical')
                .map((i: any) => ({
                    detector: i.title || i.swcID || 'Mythril Bytecode Finding',
                    impact: i.severity || 'Unknown',
                    description: i.description || i.details || 'Mythril detected a vulnerability in raw bytecode.'
                }));

            return issues;
        } catch (error) {
            console.error(`Mythril bytecode analysis failed:`, error);
            return [];
        }
    }
}
