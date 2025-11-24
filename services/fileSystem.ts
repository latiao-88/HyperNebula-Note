
import { GraphData, GraphNode, GraphLink, FileContentResult } from '../types';

// Declare external libraries
declare const mammoth: any;
declare const XLSX: any;

// --- File List Processor for Folder Import ---
export const processFileList = (files: FileList): GraphData => {
  const nodes: GraphNode[] = [];
  const links: GraphLink[] = [];
  const nodesMap = new Map<string, GraphNode>();

  const rootId = 'ROOT';
  nodes.push({
    id: rootId,
    name: '导入的文件夹',
    type: 'root',
    color: '#ef4444'
  });
  nodesMap.set(rootId, nodes[0]);

  Array.from(files).forEach(file => {
    if (file.name.startsWith('.')) return;

    // Create a simpler flat structure for stability if relative path fails
    const pathParts = (file.webkitRelativePath || file.name).split('/');
    let parentId = rootId;
    let currentPath = '';

    pathParts.forEach((part, index) => {
        const isLast = index === pathParts.length - 1;
        currentPath = currentPath ? `${currentPath}/${part}` : part;
        const id = currentPath;

        if (!nodesMap.has(id)) {
            const isFile = isLast;
            const newNode: GraphNode = {
                id: id,
                name: part,
                type: isFile ? 'file' : 'directory',
                kind: isFile ? part.split('.').pop()?.toLowerCase() : undefined,
                fileRef: isFile ? file : undefined,
                color: isFile ? getFileColor(part.split('.').pop()) : '#f59e0b'
            };
            
            nodes.push(newNode);
            nodesMap.set(id, newNode);
            links.push({ source: parentId, target: id });
        }
        parentId = id;
    });
  });

  return { nodes, links };
};

// --- Helper: File Colors ---
export const getFileColor = (ext?: string) => {
    if (!ext) return '#64748b';
    const e = ext.toLowerCase();
    if (['pdf'].includes(e)) return '#ef4444'; // Red
    if (['doc', 'docx'].includes(e)) return '#3b82f6'; // Blue
    if (['xls', 'xlsx', 'csv'].includes(e)) return '#22c55e'; // Green
    if (['md', 'txt'].includes(e)) return '#a855f7'; // Purple
    if (['jpg', 'png', 'jpeg', 'gif', 'webp', 'svg'].includes(e)) return '#f472b6'; // Pink (Images)
    return '#0ea5e9'; // Cyan default
};

// --- Content Parsers ---

const readPdfContent = async (arrayBuffer: ArrayBuffer): Promise<FileContentResult> => {
    try {
        const pdfjsLib = await import('pdfjs-dist');
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://aistudiocdn.com/pdfjs-dist@3.11.174/build/pdf.worker.min.mjs';

        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        const pdf = await loadingTask.promise;
        let fullText = '';
        
        const maxPages = Math.min(pdf.numPages, 15);
        for (let i = 1; i <= maxPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            const pageText = textContent.items.map((item: any) => item.str).join(' ');
            fullText += `<div class="pdf-page mb-4 pb-4 border-b border-gray-800">
                <h4 class="text-xs font-bold text-gray-500 mb-2">第 ${i} 页</h4>
                <p>${pageText}</p>
            </div>`;
        }
        return { content: fullText || "PDF解析内容为空" };
    } catch (e: any) {
        console.error("PDF Error:", e);
        return { content: `<p class='text-red-400'>PDF解析失败: ${e.message}</p>` };
    }
};

const readDocxContent = async (arrayBuffer: ArrayBuffer, isLegacyDoc: boolean): Promise<FileContentResult> => {
    if (isLegacyDoc) {
        try {
            const decoder = new TextDecoder('utf-8');
            const text = decoder.decode(arrayBuffer);
            const strings = text.match(/[\x20-\x7E]{4,}/g) || [];
            return { content: `<div class="p-4 bg-orange-900/20 text-orange-200 rounded">
                <h3 class="font-bold">⚠ 旧版 .doc 文件 (仅文本预览)</h3>
                <div class="whitespace-pre-wrap font-mono text-sm">${strings.join('\n')}</div>
            </div>` };
        } catch(e) {
            return { content: "无法读取 .doc 文件" };
        }
    }
    try {
        if (typeof mammoth === 'undefined') return { content: "正在加载文档解析库，请稍后重试..." };
        const result = await mammoth.convertToHtml({ arrayBuffer: arrayBuffer });
        return { content: result.value || "文档内容为空" };
    } catch (e: any) {
        return { content: `<p class='text-red-400'>Word文档解析失败: ${e.message}</p>` };
    }
};

const readExcelContent = async (arrayBuffer: ArrayBuffer): Promise<FileContentResult> => {
    try {
        if (typeof XLSX === 'undefined') return { content: "正在加载表格解析库，请稍后重试..." };
        const workbook = XLSX.read(arrayBuffer, { type: 'array' });
        if (workbook.SheetNames.length === 0) return { content: "空表格" };
        const html = XLSX.utils.sheet_to_html(workbook.Sheets[workbook.SheetNames[0]]);
        return { content: `<div class="overflow-x-auto bg-white text-black p-2 rounded text-xs">${html}</div>` };
    } catch (e: any) {
        return { content: `<p class='text-red-400'>Excel解析失败: ${e.message}</p>` };
    }
};

const readImageContent = async (file: File): Promise<FileContentResult> => {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
             const url = e.target?.result as string;
             resolve({ content: `<div class="flex justify-center p-2"><img src="${url}" class="max-w-full rounded shadow-lg" /></div>` });
        };
        reader.onerror = () => resolve({ content: "图片读取失败" });
        reader.readAsDataURL(file);
    });
};

export const readFileContent = async (file: File): Promise<FileContentResult> => {
    try {
        const buffer = await file.arrayBuffer();
        const ext = file.name.split('.').pop()?.toLowerCase();

        if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(ext || '')) {
            return await readImageContent(file);
        }
        if (ext === 'pdf') return await readPdfContent(buffer);
        if (ext === 'doc') return await readDocxContent(buffer, true);
        if (ext === 'docx') return await readDocxContent(buffer, false);
        if (['xlsx', 'xls'].includes(ext || '')) return await readExcelContent(buffer);
        
        const text = new TextDecoder().decode(buffer);
        return { content: `<div class="whitespace-pre-wrap">${text}</div>` };
    } catch (e: any) {
        console.error("File Read Error:", e);
        return { content: `<p class='text-red-500'>文件读取发生严重错误: ${e.message}</p>` };
    }
};
