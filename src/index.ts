#!/usr/bin/env node
import {
	cancel,
	confirm,
	intro,
	isCancel,
	outro,
	select,
	spinner,
	text,
} from "@clack/prompts";
import { execFileSync } from "node:child_process";
import {
	existsSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import pc from "picocolors";

const THEME_REPO = "https://github.com/Sheyiyuan/astro-theme-kirari.git";

type PackageManager = "pnpm" | "npm" | "yarn";

function getCliVersion(): string {
	try {
		const pkgPath = resolve(
			fileURLToPath(import.meta.url),
			"../../package.json",
		);
		const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as {
			version?: string;
		};
		return pkg.version ?? "0.2.0";
	} catch {
		return "0.2.0";
	}
}

function printHelp(version: string) {
	console.log(`create-kirari v${version}

Usage:
  pnpm create kirari [project-name] [options]
  npm create kirari@latest [project-name] [options]
  npx create-kirari [project-name] [options]

Options:
  -h, --help            Show help
  -v, --version         Show version
  --clean-examples      Remove official "example" showcase entries automatically
  --keep-examples       Keep official "example" showcase entries
  --no-install          Skip dependency installation
  --no-git              Skip git repository initialization
`);
}

function sanitizePackageName(name: string): string {
	return (
		basename(name)
			.trim()
			.toLowerCase()
			.replace(/\s+/g, "-")
			.replace(/[^a-z0-9._-]/g, "-")
			.replace(/^[._-]+/, "") || "kirari-blog"
	);
}

function runCmd(cmd: string, args: string[], cwd?: string) {
	execFileSync(cmd, args, {
		cwd,
		stdio: "pipe",
		shell: process.platform === "win32",
	});
}

function formatRunScript(pm: PackageManager, script: string): string {
	return pm === "npm" ? `npm run ${script}` : `${pm} ${script}`;
}

async function main() {
	const version = getCliVersion();
	const rawArgs = process.argv.slice(2);

	if (rawArgs.includes("-h") || rawArgs.includes("--help")) {
		printHelp(version);
		return;
	}
	if (rawArgs.includes("-v") || rawArgs.includes("--version")) {
		console.log(version);
		return;
	}

	const argProjectName = rawArgs.find((arg) => !arg.startsWith("-"));
	const flagCleanExamples = rawArgs.includes("--clean-examples");
	const flagKeepExamples = rawArgs.includes("--keep-examples");
	const flagNoInstall = rawArgs.includes("--no-install");
	const flagNoGit = rawArgs.includes("--no-git");

	intro(pc.bgCyan(pc.black(` create-kirari v${version} `)));

	let projectName: string;
	if (argProjectName) {
		const candidate = resolve(process.cwd(), argProjectName);
		if (existsSync(candidate)) {
			cancel(`Directory "${argProjectName}" already exists`);
			return process.exit(1);
		}
		projectName = argProjectName;
	} else {
		const answer = await text({
			message: "What is your project name?",
			placeholder: "my-blog",
			defaultValue: "my-blog",
			validate: (value) => {
				if (!value || value.trim().length === 0) {
					return "Project name is required";
				}
				if (existsSync(resolve(process.cwd(), value.trim()))) {
					return `Directory "${value.trim()}" already exists`;
				}
				return;
			},
		});

		if (isCancel(answer)) {
			cancel("Operation cancelled");
			return process.exit(0);
		}
		projectName = answer.trim();
	}

	const pmAnswer = await select({
		message: "Which package manager do you want to use?",
		options: [
			{ value: "pnpm", label: "pnpm", hint: "recommended" },
			{ value: "npm", label: "npm" },
			{ value: "yarn", label: "yarn" },
		],
		initialValue: "pnpm",
	});

	if (isCancel(pmAnswer)) {
		cancel("Operation cancelled");
		return process.exit(0);
	}
	const packageManager = pmAnswer as PackageManager;

	let shouldCleanExamples = flagCleanExamples;
	if (!flagCleanExamples && !flagKeepExamples) {
		const cleanAnswer = await confirm({
			message:
				'Remove official "example" showcase posts for a clean start?',
			initialValue: true,
		});
		if (isCancel(cleanAnswer)) {
			cancel("Operation cancelled");
			return process.exit(0);
		}
		shouldCleanExamples = cleanAnswer;
	}

	let shouldInstallDeps = !flagNoInstall;
	if (!flagNoInstall) {
		const installAnswer = await confirm({
			message: `Install dependencies with ${packageManager}?`,
			initialValue: true,
		});
		if (isCancel(installAnswer)) {
			cancel("Operation cancelled");
			return process.exit(0);
		}
		shouldInstallDeps = installAnswer;
	}

	let shouldInitGit = !flagNoGit;
	if (!flagNoGit) {
		const gitAnswer = await confirm({
			message: "Initialize a git repository?",
			initialValue: true,
		});
		if (isCancel(gitAnswer)) {
			cancel("Operation cancelled");
			return process.exit(0);
		}
		shouldInitGit = gitAnswer;
	}

	const s = spinner();
	const targetDir = resolve(process.cwd(), projectName);

	try {
		s.start("Cloning astro-theme-kirari template...");
		runCmd("git", ["clone", "--depth", "1", THEME_REPO, targetDir]);
		rmSync(join(targetDir, ".git"), { recursive: true, force: true });

		// Update package.json name and adapt package manager compatibility
		const pkgPath = join(targetDir, "package.json");
		if (existsSync(pkgPath)) {
			const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as {
				name?: string;
				packageManager?: string;
				scripts?: Record<string, string>;
			};
			pkg.name = sanitizePackageName(projectName);
			if (packageManager !== "pnpm") {
				if (pkg.scripts?.preinstall) {
					delete pkg.scripts.preinstall;
				}
				delete pkg.packageManager;
				rmSync(join(targetDir, "pnpm-lock.yaml"), { force: true });
			}
			writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");
		}
		s.stop("Project files created!");

		if (shouldCleanExamples) {
			const cleanScript = join(targetDir, "scripts", "clean-examples.js");
			if (existsSync(cleanScript)) {
				s.start('Removing official "example" showcase entries...');
				runCmd(process.execPath, [cleanScript], targetDir);
				s.stop("Official example entries removed!");
			}
		}

		if (shouldInstallDeps) {
			s.start(`Installing dependencies with ${packageManager}...`);
			if (packageManager === "yarn") {
				runCmd("yarn", [], targetDir);
			} else {
				runCmd(packageManager, ["install"], targetDir);
			}
			s.stop("Dependencies installed!");
		}

		if (shouldInitGit) {
			s.start("Initializing git repository...");
			runCmd("git", ["init"], targetDir);
			runCmd("git", ["add", "-A"], targetDir);
			try {
				runCmd(
					"git",
					["commit", "-m", "Initial commit from create-kirari"],
					targetDir,
				);
				s.stop("Git repository initialized!");
			} catch {
				s.stop(
					"Git repository initialized (initial commit skipped — configure git user.name/email if needed).",
				);
			}
		}

		outro(pc.green(`Your Kirari blog "${projectName}" is ready!`));

		console.log("\nNext steps:");
		console.log(`  ${pc.cyan("cd")} ${projectName}`);
		if (!shouldInstallDeps) {
			const installText =
				packageManager === "yarn" ? "yarn" : `${packageManager} install`;
			console.log(`  ${pc.cyan(installText)}`);
		}
		console.log(`  ${pc.cyan(formatRunScript(packageManager, "dev"))}`);
		console.log("\nHelpful commands:");
		console.log(
			`  ${pc.cyan(formatRunScript(packageManager, "new"))}             Create a new post, note, or essay`,
		);
		if (!shouldCleanExamples) {
			console.log(
				`  ${pc.cyan(formatRunScript(packageManager, "clean:examples"))}  Remove official example entries`,
			);
		}
		console.log(
			`  ${pc.cyan("src/config.ts")}       Customize title, theme hue, backgrounds, and navbar`,
		);
		console.log("\nHappy blogging!");
	} catch (error) {
		s.stop("Failed to create project");
		const message = error instanceof Error ? error.message : String(error);
		console.error(pc.red(`Error: ${message}`));
		process.exit(1);
	}
}

main();
