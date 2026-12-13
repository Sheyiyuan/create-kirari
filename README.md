# create-kirari

CLI tool to scaffold a new [Kirari](https://github.com/Sheyiyuan/astro-theme-kirari) Astro blog project.

## Usage

```bash
# pnpm (recommended)
pnpm create kirari

# npm
npm create kirari@latest

# yarn
yarn create kirari

# npx
npx create-kirari
```

You can also pass a project name and flags directly:

```bash
pnpm create kirari my-blog --clean-examples
```

### Options

- `-h, --help`: Show help message
- `-v, --version`: Print CLI version
- `--clean-examples`: Automatically remove official `example` showcase entries
- `--keep-examples`: Keep official `example` showcase entries
- `--no-install`: Skip dependency installation
- `--no-git`: Skip git repository initialization

## What it does

1. Prompts for project name and updates `package.json`
2. Selects package manager (`pnpm` / `npm` / `yarn`) and adapts lockfile/scripts automatically
3. Clones the latest `astro-theme-kirari` template cleanly across macOS, Linux, and Windows
4. Optionally removes official `example` showcase entries via `scripts/clean-examples.js`
5. Installs dependencies and initializes a fresh git repository (optional)

## License

MIT
