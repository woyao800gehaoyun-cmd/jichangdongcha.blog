export function countChineseChars(text: string): number {
  const cleaned = text
    .replace(/^---[\s\S]*?---/, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`]*`/g, '')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[#>*_|~-]/g, '');
  const matches = cleaned.match(/[\u4e00-\u9fff0-9a-zA-Z]/g);
  return matches ? matches.length : 0;
}

export function formatUnitPrice(val: number | null): string {
  if (val === null || Number.isNaN(val)) return '待核验';
  return `¥${val.toFixed(val < 0.2 ? 3 : 2)}/GB`;
}
