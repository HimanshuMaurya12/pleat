export declare const INSTALL_TARGETS: readonly ['agents', 'project', 'claude', 'gemini'];
export type InstallTarget = (typeof INSTALL_TARGETS)[number];
interface TargetInfo {
    dir: string;
    where: string;
    readers: string;
}
export declare function targetInfo(target: InstallTarget, cwd?: string, home?: string): TargetInfo;
/** The command an MCP client should run to start this server. */
export declare function mcpLaunch(): {
    command: string;
    args: string[];
};
export interface InstallResult {
    dest: string;
    changed: boolean;
    message: string;
}
export declare function installSkill(target: InstallTarget, opts?: {
    force?: boolean;
    dryRun?: boolean;
    cwd?: string;
    home?: string;
}): InstallResult;
export {};
