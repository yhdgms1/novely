import corePackage from '../../core/package.json';
import resetPackage from '../../reset/package.json';
import rendererPackage from '../../solid-renderer/package.json';
import vitePluginPackage from '../../vite-plugin-novely/package.json';

const workspaceVersions = {
	'@novely/core': corePackage.version,
	'@novely/reset': resetPackage.version,
	'@novely/solid-renderer': rendererPackage.version,
	'@novely/vite-plugin-novely': vitePluginPackage.version,
} as const;

type PackageManifest = {
	dependencies?: Record<string, string>;
	devDependencies?: Record<string, string>;
};

/**
 * The monorepo template uses workspace links. Generated projects must use
 * published versions instead, sourced from the workspace manifests at build time.
 */
const resolveWorkspaceDependencies = (content: string) => {
	const manifest = JSON.parse(content) as PackageManifest;

	for (const section of ['dependencies', 'devDependencies'] as const) {
		const dependencies = manifest[section];

		if (!dependencies) continue;

		for (const [name, specifier] of Object.entries(dependencies)) {
			if (!specifier.startsWith('workspace:')) continue;

			const version = workspaceVersions[name as keyof typeof workspaceVersions];

			if (!version) {
				throw new Error(`No published version is configured for workspace dependency "${name}".`);
			}

			dependencies[name] = `~${version}`;
		}
	}

	return JSON.stringify(manifest, null, 2);
};

export { resolveWorkspaceDependencies };
