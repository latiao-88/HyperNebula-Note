
import React, { useEffect, useRef, useState } from 'react';
import { GraphNode, GraphLink } from '../types';
import { translations } from '../utils/i18n';

interface SidebarProps {
  node: GraphNode | null;
  nodeContent: string;
  allNodes: GraphNode[];
  links: GraphLink[];
  onUpdate: (id: string, data: Partial<GraphNode>) => void;
  onDelete: (id: string) => void;
  onAttachFile: (file: File) => void;
  onLink: (targetId: string) => void;
  onUnlink: (targetId: string) => void;
  onCreateChild: (parentId: string, anchorText: string, anchorScrollProp: number) => void;
  onClose: () => void;
  lang?: string;
}

// 10 Colors: Added Lime (#84cc16) and Orange (#f97316)
const NODE_COLORS = [
    '#f59e0b', '#ef4444', '#3b82f6', '#10b981', '#8b5cf6', 
    '#ec4899', '#06b6d4', '#64748b', '#84cc16', '#f97316'
];

const FONT_COLORS = [
    '#000000', '#ef4444', '#3b82f6', '#10b981', '#8b5cf6'
];

const Sidebar: React.FC<SidebarProps> = ({
  node, nodeContent, allNodes, links, onUpdate, onDelete, onAttachFile, onLink, onUnlink, onCreateChild, onClose, lang = 'zh-CN'
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const contentDivRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const [msg, setMsg] = useState('');
  const [isLinking, setIsLinking] = useState(false);

  const t = translations[lang as keyof typeof translations] || translations['zh-CN'];

  useEffect(() => { document.execCommand('styleWithCSS', false, 'false'); }, []);

  // Anchor Highlight
  useEffect(() => {
    if (!node?.anchorText) return;
    const searchText = node.anchorText;
    const container = node.fileRef ? contentDivRef.current : editorRef.current;
    if (container) {
        if (node.anchorScrollProp !== undefined) {
            const targetTop = node.anchorScrollProp * (container.scrollHeight - container.clientHeight);
            container.scrollTo({ top: targetTop, behavior: 'auto' });
        }
        
        const timer = setTimeout(() => {
             // @ts-ignore
             if (window.find && window.find(searchText, false, false, true, false, false, false)) {
                 setMsg("已定位到锚点");
                 const sel = window.getSelection();
                 if (sel && sel.rangeCount > 0) {
                     try {
                         if (node.fileRef) {
                            const range = sel.getRangeAt(0);
                            const span = document.createElement("span");
                            span.style.backgroundColor = "#facc15"; 
                            span.style.color = "#000";
                            span.style.borderBottom = "2px solid red";
                            range.surroundContents(span);
                            span.scrollIntoView({ block: 'center', behavior: 'smooth' });
                         } else {
                             editorRef.current?.focus();
                             sel.getRangeAt(0).startContainer.parentElement?.scrollIntoView({ block: 'center' });
                         }
                     } catch(e) {}
                 }
             }
             setTimeout(() => setMsg(''), 3000);
        }, 300);
        return () => clearTimeout(timer);
    }
  }, [node?.id, node?.anchorText]);

  useEffect(() => {
      if (editorRef.current && !node?.fileRef) {
          if (editorRef.current.innerHTML !== (node?.content || '')) {
              editorRef.current.innerHTML = node?.content || '';
          }
      }
  }, [node?.id, node?.fileRef]);

  if (!node) return null;

  const linkedIds = new Set(links.filter(l => {
      const s = typeof l.source === 'object' ? (l.source as any).id : l.source;
      const t = typeof l.target === 'object' ? (l.target as any).id : l.target;
      return s === node.id || t === node.id;
  }).map(l => {
      const s = typeof l.source === 'object' ? (l.source as any).id : l.source;
      const t = typeof l.target === 'object' ? (l.target as any).id : l.target;
      return s === node.id ? t : s;
  }));

  const availableNodes = allNodes.filter(n => n.id !== node.id && !linkedIds.has(n.id));

  const getSelectionData = () => {
      const selection = window.getSelection();
      const text = selection?.toString().trim();
      const el = node.fileRef ? contentDivRef.current : editorRef.current;
      const percentage = el ? el.scrollTop / (el.scrollHeight - el.clientHeight || 1) : 0;
      return { text, percentage };
  };

  const handleSetAnchor = () => {
      const { text, percentage } = getSelectionData();
      if (!text) return setMsg("请先选择文字！");
      const firstLine = text.split('\n')[0].trim();
      onUpdate(node.id, { anchorText: text, anchorScrollProp: percentage, name: firstLine.substring(0, 50) || node.name });
      setMsg("锚点已保存！");
      setTimeout(() => setMsg(''), 2000);
  };

  const handleExtractChild = () => {
      const { text, percentage } = getSelectionData();
      if (!text) return setMsg("请先选择文字！");
      onCreateChild(node.id, text, percentage);
      setMsg("子节点已提取！");
      setTimeout(() => setMsg(''), 2000);
  };

  const handleOpenFile = () => {
      if (!node.fileRef) return;
      const url = URL.createObjectURL(node.fileRef);
      const a = document.createElement('a');
      a.href = url; a.download = node.fileRef.name; a.click();
      URL.revokeObjectURL(url);
  };

  const execCmd = (command: string, value: string | undefined = undefined) => {
      document.execCommand(command, false, value);
      handleEditorInput(); 
  };
  const preventFocusLoss = (e: React.MouseEvent) => e.preventDefault();

  const handleEditorInput = () => {
      if (!editorRef.current) return;
      const html = editorRef.current.innerHTML;
      const plainText = editorRef.current.innerText;
      const firstLine = plainText.split('\n')[0].trim();
      onUpdate(node.id, { content: html, name: firstLine.substring(0, 30) || t.node.newNode });
  };

  const isHtml = (str: string) => /<\/?[a-z][\s\S]*>/i.test(str);
  const handleEditAsText = () => {
      const temp = document.createElement("div");
      temp.innerHTML = node.content || '';
      onUpdate(node.id, { content: temp.innerText });
  };

  // Table Functions
  const insertTable = () => {
      const tableHtml = `
        <table style="border-collapse: collapse; width: 100%; margin: 10px 0; background: white;">
            <tbody>
                <tr><td style="border: 1px solid #000; padding: 5px;">Head 1</td><td style="border: 1px solid #000; padding: 5px;">Head 2</td></tr>
                <tr><td style="border: 1px solid #000; padding: 5px;">Cell 1</td><td style="border: 1px solid #000; padding: 5px;">Cell 2</td></tr>
            </tbody>
        </table>
      `;
      execCmd('insertHTML', tableHtml);
  };

  const getTableElement = () => {
    const sel = window.getSelection();
    if (!sel?.rangeCount) return null;
    let el = sel.anchorNode as HTMLElement | null;
    if (el && el.nodeType === 3) el = el.parentElement;
    while (el && el.nodeName !== 'TD' && el.nodeName !== 'TH') {
        if (el === editorRef.current) return null;
        el = el.parentElement;
    }
    return el;
  };

  const addTableRow = () => {
      const cell = getTableElement();
      if (!cell) return alert("请先点击表格内部");
      const row = cell.parentElement as HTMLTableRowElement;
      const newRow = row.cloneNode(true) as HTMLTableRowElement;
      Array.from(newRow.children).forEach(child => child.innerHTML = '<br>');
      row.insertAdjacentElement('afterend', newRow);
      handleEditorInput();
  };

  const addTableCol = () => {
      const cell = getTableElement();
      if (!cell) return alert("请先点击表格内部");
      const row = cell.parentElement as HTMLTableRowElement;
      const cellIndex = (cell as HTMLTableCellElement).cellIndex;
      const table = row.parentElement?.parentElement as HTMLTableElement;
      if (table) {
          Array.from(table.rows).forEach(tr => {
              if (tr.cells.length > cellIndex) {
                  const newCell = tr.cells[cellIndex].cloneNode(true) as HTMLElement;
                  newCell.innerHTML = '<br>';
                  tr.cells[cellIndex].insertAdjacentElement('afterend', newCell);
              }
          });
          handleEditorInput();
      }
  };

  const deleteTableRow = () => {
      const cell = getTableElement();
      if (!cell) return alert("请先点击表格内部");
      const row = cell.parentElement as HTMLTableRowElement;
      row.remove();
      handleEditorInput();
  };

  const deleteTableCol = () => {
      const cell = getTableElement();
      if (!cell) return alert("请先点击表格内部");
      const cellIndex = (cell as HTMLTableCellElement).cellIndex;
      const row = cell.parentElement as HTMLTableRowElement;
      const table = row.parentElement?.parentElement as HTMLTableElement;
      if (table) {
          Array.from(table.rows).forEach(tr => {
              if (tr.cells.length > cellIndex) {
                  tr.deleteCell(cellIndex);
              }
          });
          handleEditorInput();
      }
  };

  const handleExportNode = () => {
      const blob = new Blob([
          `<html><head><meta charset="utf-8"><title>${node.name}</title></head><body>${node.content}</body></html>`
      ], { type: 'text/html' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${node.name}.html`;
      a.click();
  };

  return (
    <div className="absolute top-5 right-5 w-[550px] bg-gray-900/95 border border-gray-700 rounded-2xl shadow-2xl text-gray-100 flex flex-col max-h-[90vh] overflow-hidden z-50 backdrop-blur-md animate-fade-in-right ring-1 ring-white/10">
      
      {/* Header */}
      <div className="p-5 border-b border-gray-800 bg-gray-800/30 space-y-4">
         <div className="flex justify-between items-start gap-2">
            <input 
                value={node.name}
                onChange={(e) => onUpdate(node.id, { name: e.target.value })}
                className="bg-transparent text-2xl font-bold focus:outline-none text-white w-full border-b border-transparent focus:border-indigo-500 transition-colors placeholder-gray-600"
                placeholder={t.node.namePlaceholder}
            />
            <button onClick={onClose} className="text-gray-500 hover:text-white p-1 rounded-full hover:bg-gray-800 transition">✕</button>
         </div>

         <div className="flex justify-between items-end flex-wrap gap-2">
             <div className="flex flex-wrap gap-1.5 w-full sm:w-auto">
                 {NODE_COLORS.map(c => (
                     <button key={c} onClick={() => onUpdate(node.id, { color: c })} className={`w-5 h-5 rounded-full border-2 ${node.color === c ? 'border-white scale-110' : 'border-transparent opacity-60'}`} style={{ backgroundColor: c }} />
                 ))}
             </div>
             
             <div className="flex items-center gap-2 mt-2 sm:mt-0">
                 <div className="flex items-center gap-1 text-xs text-gray-400 bg-gray-900/50 px-2 py-1 rounded border border-gray-700">
                     <span>R:</span>
                     <input 
                        type="number" min="10" max="200"
                        value={node.radius || (node.type === 'root' ? 28 : 18)}
                        onChange={(e) => onUpdate(node.id, { radius: parseInt(e.target.value) })}
                        className="w-12 bg-transparent text-white outline-none text-right"
                     />
                 </div>
                 <button 
                    onClick={() => onUpdate(node.id, { labelPosition: node.labelPosition === 'inside' ? 'outside' : 'inside' })}
                    className="text-xs px-2 py-1 bg-gray-800 border border-gray-700 rounded text-gray-300 hover:bg-gray-700"
                    title="切换文字位置"
                 >
                    {t.editor.textPos} {node.labelPosition === 'inside' ? t.editor.inside : t.editor.outside}
                 </button>
             </div>
         </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar flex flex-col bg-gray-900/50">
        
        {/* Actions - Unified Toolbar */}
        <div className="flex justify-between items-center bg-gray-800/50 p-2 rounded-lg border border-gray-700/50">
             <div className="flex gap-2">
                 <button onClick={handleSetAnchor} className="text-xs text-indigo-300 border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 rounded-full hover:bg-indigo-500/20 transition-colors flex items-center gap-1">
                     {t.editor.anchor}
                 </button>
                 <button onClick={handleExtractChild} className="text-xs text-emerald-300 border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 rounded-full hover:bg-emerald-500/20 transition-colors flex items-center gap-1">
                     {t.editor.extract}
                 </button>
                 {!node.fileRef && (
                     <button onClick={handleExportNode} className="text-xs text-blue-300 border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 rounded-full hover:bg-blue-500/20 transition-colors">
                        {t.editor.exportNote}
                     </button>
                 )}
             </div>
             {!node.fileRef && <button onClick={() => fileInputRef.current?.click()} className="text-xs text-gray-400 hover:text-indigo-400 flex items-center gap-1">{t.editor.attach}</button>}
        </div>

        {/* File Info */}
        {node.fileRef && (
            <div className="bg-gray-800/80 p-3 rounded-lg border border-gray-700 flex justify-between items-center">
                <div className="truncate pr-2 flex-1 text-sm text-gray-200">{node.fileRef.name}</div>
                <div className="flex gap-2">
                     <button onClick={handleOpenFile} className="text-gray-400 hover:text-white">📥</button>
                     <button onClick={() => onUpdate(node.id, { fileRef: undefined })} className="text-gray-500 hover:text-rose-400">✕</button>
                </div>
            </div>
        )}
        <input type="file" ref={fileInputRef} className="hidden" onChange={e => e.target.files?.[0] && onAttachFile(e.target.files[0])} />
        
        <div className={`text-center text-xs font-bold h-4 transition-opacity ${msg ? 'opacity-100 text-emerald-400' : 'opacity-0'}`}>{msg}</div>

        {/* Editor */}
        <div className="flex-1 flex flex-col min-h-[400px] border border-gray-700 rounded-lg bg-white overflow-hidden relative shadow-inner">
            {!node.fileRef && (
                <div className="flex flex-col gap-1 p-2 border-b border-gray-200 bg-gray-50 text-gray-700 select-none text-sm">
                    {/* Row 1: Text Formatting */}
                    <div className="flex items-center flex-wrap gap-1">
                        <div className="flex gap-0.5 mr-2">
                            <button onMouseDown={preventFocusLoss} onClick={() => execCmd('formatBlock', 'H1')} className="px-1.5 py-0.5 hover:bg-gray-200 rounded font-bold" title="H1">H1</button>
                            <button onMouseDown={preventFocusLoss} onClick={() => execCmd('formatBlock', 'H2')} className="px-1.5 py-0.5 hover:bg-gray-200 rounded font-bold" title="H2">H2</button>
                            <button onMouseDown={preventFocusLoss} onClick={() => execCmd('formatBlock', 'H3')} className="px-1.5 py-0.5 hover:bg-gray-200 rounded font-bold" title="H3">H3</button>
                            <button onMouseDown={preventFocusLoss} onClick={() => execCmd('formatBlock', 'H4')} className="px-1.5 py-0.5 hover:bg-gray-200 rounded font-bold" title="H4">H4</button>
                        </div>
                        <div className="w-px h-4 bg-gray-300 mx-1"></div>
                        
                        <button onMouseDown={preventFocusLoss} onClick={() => execCmd('fontSize', '2')} className="px-2 hover:bg-gray-200 rounded text-xs" title="13px">A</button>
                        <button onMouseDown={preventFocusLoss} onClick={() => execCmd('fontSize', '3')} className="px-2 hover:bg-gray-200 rounded text-sm font-bold bg-white border border-gray-300" title="15px">A</button>
                        <button onMouseDown={preventFocusLoss} onClick={() => execCmd('fontSize', '4')} className="px-2 hover:bg-gray-200 rounded text-lg font-bold" title="18px">A</button>
                        <button onMouseDown={preventFocusLoss} onClick={() => execCmd('fontSize', '5')} className="px-2 hover:bg-gray-200 rounded text-xl font-bold" title="24px">A</button>
                        
                        <div className="w-px h-4 bg-gray-300 mx-1"></div>
                        <button onMouseDown={preventFocusLoss} onClick={() => execCmd('bold')} className="w-6 hover:bg-gray-200 rounded font-bold">B</button>
                        <button onMouseDown={preventFocusLoss} onClick={() => execCmd('italic')} className="w-6 hover:bg-gray-200 rounded italic">I</button>
                        <button onMouseDown={preventFocusLoss} onClick={() => execCmd('underline')} className="w-6 hover:bg-gray-200 rounded underline">U</button>
                        <button onMouseDown={preventFocusLoss} onClick={() => execCmd('hiliteColor', '#facc15')} className="w-6 hover:bg-gray-200 rounded bg-yellow-300 border" title="Highight">A</button>
                        <button onMouseDown={preventFocusLoss} onClick={() => execCmd('hiliteColor', 'transparent')} className="w-6 hover:bg-gray-200 rounded text-gray-400" title="Clear">✕</button>
                    </div>

                    {/* Row 2: Colors & Insert */}
                    <div className="flex items-center flex-wrap gap-1 border-t border-gray-200 pt-1 mt-1">
                        {FONT_COLORS.map(c => (
                             <button key={c} onMouseDown={preventFocusLoss} onClick={() => execCmd('foreColor', c)} className="w-3.5 h-3.5 rounded-sm border hover:scale-125 transition-transform" style={{ backgroundColor: c }} />
                        ))}
                         <div className="w-px h-4 bg-gray-300 mx-1"></div>
                         <button onMouseDown={preventFocusLoss} onClick={() => execCmd('insertHTML', '<input type="checkbox" />&nbsp;')} className="w-6 hover:bg-gray-200 rounded" title="Checkbox">☑</button>
                         <div className="w-px h-4 bg-gray-300 mx-1"></div>
                         <button onMouseDown={preventFocusLoss} onClick={insertTable} className="w-6 hover:bg-gray-200 rounded" title="Table">📅</button>
                         <button onMouseDown={preventFocusLoss} onClick={addTableRow} className="px-1.5 hover:bg-gray-200 rounded text-xs" title="Row+">R+</button>
                         <button onMouseDown={preventFocusLoss} onClick={deleteTableRow} className="px-1.5 hover:bg-red-100 text-red-600 rounded text-xs" title="Row-">R-</button>
                         <button onMouseDown={preventFocusLoss} onClick={addTableCol} className="px-1.5 hover:bg-gray-200 rounded text-xs" title="Col+">C+</button>
                         <button onMouseDown={preventFocusLoss} onClick={deleteTableCol} className="px-1.5 hover:bg-red-100 text-red-600 rounded text-xs" title="Col-">C-</button>
                    </div>
                </div>
            )}
            
            <style>{`
                #neurite-editor { font-size: 15px; line-height: 1.7; color: #374151; }
                #neurite-editor font[size="2"] { font-size: 13px !important; }
                #neurite-editor font[size="3"] { font-size: 15px !important; } 
                #neurite-editor font[size="4"] { font-size: 18px !important; }
                #neurite-editor font[size="5"] { font-size: 24px !important; }
                
                #neurite-editor h1 { font-size: 2.25em !important; font-weight: 800 !important; margin: 0.6em 0 0.4em; border-bottom: 2px solid #f3f4f6; padding-bottom: 0.2em; }
                #neurite-editor h2 { font-size: 1.75em !important; font-weight: 700 !important; margin: 0.6em 0 0.4em; }
                #neurite-editor h3 { font-size: 1.5em !important; font-weight: 700 !important; margin: 0.5em 0 0.3em; color: #4b5563; }
                #neurite-editor h4 { font-size: 1.25em !important; font-weight: 600 !important; margin: 0.5em 0 0.3em; }
                
                #neurite-editor table { border-collapse: collapse; width: 100%; margin: 10px 0; background-color: white; }
                #neurite-editor td, #neurite-editor th { 
                    border: 1px solid #000 !important; 
                    padding: 6px 10px; 
                    color: #000 !important; 
                    background-color: #fff;
                    resize: both; 
                    overflow: auto;
                    min-width: 30px;
                }
            `}</style>

            <div 
                id="neurite-editor"
                ref={editorRef}
                contentEditable={!node.fileRef}
                onInput={handleEditorInput}
                className={`flex-1 p-6 outline-none overflow-y-auto ${node.fileRef ? 'bg-gray-50 cursor-default' : 'bg-white'}`}
                data-placeholder={t.editor.placeholder}
                onKeyDown={e => {
                    if (e.key === 'Tab') {
                        e.preventDefault();
                        document.execCommand('insertHTML', false, '&emsp;');
                    }
                }}
            />
            
            {node.fileRef && (
                <div ref={contentDivRef} className="absolute inset-0 p-6 overflow-y-auto bg-white text-gray-800 z-10 leading-relaxed" dangerouslySetInnerHTML={{ __html: nodeContent || '' }} />
            )}

            {!node.fileRef && isHtml(node.content || '') && (
                <button onClick={handleEditAsText} className="absolute bottom-4 right-4 bg-white border border-gray-200 text-gray-600 text-xs px-2 py-1 rounded shadow-sm hover:bg-gray-50 z-20">{t.editor.toText}</button>
            )}
        </div>

        {/* Links */}
        <div className="mt-4 bg-gray-800/40 p-4 rounded-lg border border-gray-700/50">
             <div className="flex justify-between items-center mb-3">
                 <div className="text-xs font-bold text-gray-400">🔗</div>
                 <button onClick={() => setIsLinking(!isLinking)} className="text-xs text-indigo-400 hover:text-indigo-300">{isLinking ? 'Cancel' : '+ Link'}</button>
             </div>
             {isLinking && (
                 <select className="w-full bg-gray-900 border border-gray-600 rounded mb-2 text-sm p-1" onChange={(e) => { if (e.target.value) { onLink(e.target.value); e.target.value=''; } }}>
                     <option value="">Select node...</option>
                     {availableNodes.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
                 </select>
             )}
             <div className="flex flex-wrap gap-2">
                 {allNodes.filter(n => linkedIds.has(n.id)).map(n => (
                     <div key={n.id} className="bg-gray-800 px-2 py-1 rounded text-xs flex items-center gap-2 border border-gray-700">
                         <span className="w-2 h-2 rounded-full" style={{ backgroundColor: n.color }}></span>
                         <span className="truncate max-w-[80px]">{n.name}</span>
                         <button onClick={() => onUnlink(n.id)} className="text-gray-500 hover:text-rose-400 font-bold">×</button>
                     </div>
                 ))}
             </div>
        </div>

      </div>
    </div>
  );
};

export default Sidebar;
