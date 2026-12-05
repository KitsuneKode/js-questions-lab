export function buildAgentNotFoundMarkdown(pathname: string, origin: string): string {
  return `# Page not found

The requested path \`${pathname}\` does not exist on JS Questions Lab, so the correct response is HTTP 404.

Useful starting points:

- [JavaScript interview practice homepage](${origin}/en)
- [Question library](${origin}/en/questions)
- [llms.txt agent instructions](${origin}/llms.txt)
- [XML sitemap](${origin}/sitemap.xml)
`;
}
