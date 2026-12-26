/** esbuild turns imported images into data URLs. */
declare module '*.webp' {
	const dataUrl: string;
	export default dataUrl;
}
