/** Collects every .glsl file and resolves `#include name` + the shared prelude. */
const files = import.meta.glob('../shaders/**/*.glsl', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const byName = new Map<string, string>();
for (const [path, src] of Object.entries(files)) byName.set(path.split('/').pop()!.replace('.glsl', ''), src);

function resolve(src: string, seen = new Set<string>()): string {
  return src.replace(/^[ \t]*#include\s+(\w+)\s*$/gm, (_, n) => {
    if (seen.has(n)) return '';
    seen.add(n);
    const s = byName.get(n);
    if (s === undefined) throw new Error(`missing shader include ${n}`);
    return resolve(s, seen);
  });
}

export function buildSource(name: string, defines: Record<string, string | number>): string {
  const src = byName.get(name);
  if (src === undefined) throw new Error(`missing shader ${name}`);
  const d = Object.entries(defines).map(([k, v]) => `#define ${k} ${v}`).join('\n');
  return `#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp sampler3D;\nprecision highp usampler2D;\n${d}\n${resolve(src)}`;
}
