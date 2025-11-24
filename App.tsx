
import React, { useState, useEffect } from 'react';
import GraphCanvas from './components/GraphCanvas';
import Sidebar from './components/Sidebar';
import ProjectSidebar from './components/ProjectSidebar';
import { readFileContent, getFileColor } from './services/fileSystem';
import { getExportTemplate } from './utils/exportTemplate';
import { GraphData, GraphNode } from './types';
import { translations } from './utils/i18n';

const App: React.FC = () => {
  const [dim, setDim] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [lang, setLang] = useState('zh-CN');
  
  // Get current translations based on state
  const t = translations[lang as keyof typeof translations] || translations['zh-CN'];

  // --- Initial Data ---
  const [data, setData] = useState<GraphData>({
    nodes: [{
        id: 'guide',
        name: translations['zh-CN'].guide.name, // Initial load default
        type: 'root',
        content: translations['zh-CN'].guide.content,
        color: '#f59e0b',
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
        labelPosition: 'outside',
        radius: 28
    }],
    links: []
  });

  const [currentProjectName, setCurrentProjectName] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [nodeContent, setNodeContent] = useState('');
  
  // UI States
  const [showProjectPanel, setShowProjectPanel] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportPassword, setExportPassword] = useState('');
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);

  // Resize
  useEffect(() => {
    const handler = () => setDim({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);

  // --- Dynamic Guide Language Update ---
  // This effect updates the 'guide' node whenever the language changes
  useEffect(() => {
      setData(prev => ({
          ...prev,
          nodes: prev.nodes.map(n => {
              if (n.id === 'guide') {
                  return {
                      ...n,
                      name: t.guide.name,
                      content: t.guide.content
                  };
              }
              return n;
          })
      }));
  }, [lang, t]); // Dependencies: lang and t

  // --- Node Operations ---

  const addNode = () => {
    const id = `n-${Date.now()}`;
    const newNode: GraphNode = {
        id,
        name: t.node.newNode,
        type: 'node',
        content: '',
        x: dim.w / 2 + (Math.random() - 0.5) * 60,
        y: dim.h / 2 + (Math.random() - 0.5) * 60,
        color: '#6366f1', // Indigo-500
        radius: 18,
        labelPosition: 'outside'
    };
    setData(prev => ({ ...prev, nodes: [...prev.nodes, newNode] }));
    handleNodeClick(newNode);
  };

  const createChildNode = (parentId: string, anchorText: string, anchorScrollProp: number) => {
    const parent = data.nodes.find(n => n.id === parentId);
    if (!parent) return;

    const newId = `n-${Date.now()}`;
    const name = anchorText.split('\n')[0].trim().substring(0, 50) + (anchorText.length > 50 ? '...' : '');

    const newNode: GraphNode = {
        id: newId,
        name: name || t.node.childNode,
        type: 'node', 
        fileRef: parent.fileRef, 
        content: parent.content, 
        kind: parent.kind,
        color: parent.color,
        anchorText: anchorText,
        anchorScrollProp: anchorScrollProp,
        x: (parent.x || dim.w/2) + (Math.random() - 0.5) * 100,
        y: (parent.y || dim.h/2) + (Math.random() - 0.5) * 100,
        radius: 18,
        labelPosition: 'outside'
    };

    setData(prev => ({
        nodes: [...prev.nodes, newNode],
        links: [...prev.links, { source: parent.id, target: newId, value: 1 }]
    }));
  };

  const updateNode = (id: string, patch: Partial<GraphNode>) => {
    setData(prev => ({
        ...prev,
        nodes: prev.nodes.map(n => n.id === id ? { ...n, ...patch } : n)
    }));
  };

  const deleteNode = (id: string) => {
    setData(prev => ({
        nodes: prev.nodes.filter(n => n.id !== id),
        links: prev.links.filter(l => {
             const s = typeof l.source === 'object' ? (l.source as any).id : l.source;
             const t = typeof l.target === 'object' ? (l.target as any).id : l.target;
             return s !== id && t !== id;
        })
    }));
    if (selectedId === id) setSelectedId(null);
  };

  const linkNodes = (targetId: string) => {
    if (!selectedId || targetId === selectedId) return;
    const exists = data.links.some(l => {
        const s = typeof l.source === 'object' ? (l.source as any).id : l.source;
        const t = typeof l.target === 'object' ? (l.target as any).id : l.target;
        return (s === selectedId && t === targetId) || (s === targetId && t === selectedId);
    });
    if (exists) return;
    setData(prev => ({
        ...prev,
        links: [...prev.links, { source: selectedId, target: targetId, value: 1 }]
    }));
  };

  const unlinkNodes = (targetId: string) => {
    if (!selectedId) return;
    setData(prev => ({
        ...prev,
        links: prev.links.filter(l => {
             const s = typeof l.source === 'object' ? (l.source as any).id : l.source;
             const t = typeof l.target === 'object' ? (l.target as any).id : l.target;
             return !((s === selectedId && t === targetId) || (s === targetId && t === selectedId));
        })
    }));
  };

  const handleLinkClick = (clickedNode: GraphNode) => {
      if (!selectedId) { handleNodeClick(clickedNode); return; }
      if (clickedNode.id === selectedId) return;
      
      const exists = data.links.some(l => {
        const s = typeof l.source === 'object' ? (l.source as any).id : l.source;
        const t = typeof l.target === 'object' ? (l.target as any).id : l.target;
        return (s === selectedId && t === clickedNode.id) || (s === clickedNode.id && t === selectedId);
      });

      exists ? unlinkNodes(clickedNode.id) : linkNodes(clickedNode.id);
  };

  const handleAttachFile = async (file: File) => {
      if (!selectedId) return;
      const ext = file.name.split('.').pop();
      const nameWithoutExt = file.name.replace(/\.[^/.]+$/, "");
      
      setNodeContent('<div class="animate-pulse text-blue-400">正在解析...</div>');
      const res = await readFileContent(file);
      setNodeContent(res.content);

      updateNode(selectedId, {
          fileRef: file,
          name: nameWithoutExt,
          kind: ext,
          color: getFileColor(ext),
          content: res.content,
          anchorText: undefined,
          anchorScrollProp: undefined
      });
  };

  const handleNodeClick = async (node: GraphNode | null) => {
      if (!node) { setSelectedId(null); return; }
      setSelectedId(node.id);
      if (node.content) {
          setNodeContent(node.content);
      } else if (node.fileRef) {
          const res = await readFileContent(node.fileRef);
          setNodeContent(res.content);
      } else {
          setNodeContent('');
      }
  };

  const handleExportReader = (useEncryption: boolean) => {
      if (useEncryption && !exportPassword) { alert("请设置密码"); return; }
      
      const htmlContent = getExportTemplate(data, useEncryption ? exportPassword : undefined);
      const blob = new Blob([htmlContent], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `neurite-${useEncryption ? 'encrypted' : 'public'}-${new Date().toISOString().slice(0,10)}.html`;
      a.click();
      setShowExportModal(false);
      setExportPassword('');
  };

  const loadProjectData = (newData: GraphData, name: string) => {
      const centeredNodes = newData.nodes.map(n => ({
          ...n,
          x: dim.w / 2 + (Math.random() - 0.5) * 50,
          y: dim.h / 2 + (Math.random() - 0.5) * 50,
          vx: 0, vy: 0
      }));
      setData({ nodes: centeredNodes, links: newData.links });
      setCurrentProjectName(name); 
      setShowProjectPanel(false);
  };

  const handleNewProject = () => {
      setData({
          nodes: [{
              id: `root-${Date.now()}`,
              name: t.project.newProject,
              type: 'root',
              content: '',
              color: '#f59e0b',
              x: window.innerWidth / 2,
              y: window.innerHeight / 2,
              radius: 28
          }],
          links: []
      });
      setCurrentProjectName(null);
      setSelectedId(null); 
      setShowProjectPanel(false);
  };

  const selectedNode = data.nodes.find(n => n.id === selectedId) || null;

  return (
    <div className="w-screen h-screen bg-gray-950 overflow-hidden text-gray-100 font-sans selection:bg-indigo-500 selection:text-white">
        
        {/* Top Toolbar */}
        <div className="absolute top-6 left-6 z-20 flex items-center gap-3 bg-gray-900/60 backdrop-blur-xl border border-white/5 p-1.5 rounded-full shadow-2xl ring-1 ring-white/5">
            
            <button 
                onClick={() => setShowProjectPanel(true)} 
                className="flex items-center gap-2 px-5 py-2 rounded-full bg-gradient-to-r from-gray-800 to-gray-900 hover:from-gray-700 hover:to-gray-800 border border-white/10 text-gray-200 hover:text-white transition-all duration-300 group shadow-lg"
            >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 opacity-70 group-hover:opacity-100 transition-opacity text-indigo-400">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
                </svg>
                <span className="font-bold text-sm max-w-[100px] truncate">{currentProjectName || t.project.title}</span>
            </button>

            <div className="w-px h-6 bg-white/10"></div>

            <button 
                onClick={addNode} 
                className="flex items-center gap-2 px-5 py-2 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold shadow-lg shadow-indigo-900/50 hover:shadow-indigo-500/50 hover:-translate-y-0.5 transition-all duration-300"
            >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
                <span className="text-sm">{t.node.newNode}</span>
            </button>

            <div className="w-px h-6 bg-white/10"></div>

            <button 
                onClick={() => setShowExportModal(true)} 
                className="flex items-center gap-2 px-4 py-2 rounded-full text-gray-400 hover:text-rose-300 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all duration-300"
                title={t.export.title}
            >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                </svg>
                <span className="text-sm font-medium">{t.export.title}</span>
            </button>
            
            <div className="w-px h-6 bg-white/10"></div>
            
            <div className="relative">
                <button onClick={() => setIsLangMenuOpen(!isLangMenuOpen)} className="px-3 py-2 text-gray-400 hover:text-white text-lg transition-colors">🌐</button>
                {isLangMenuOpen && (
                    <>
                        <div className="fixed inset-0 z-30" onClick={() => setIsLangMenuOpen(false)}></div>
                        <div className="absolute right-0 top-full mt-2 w-32 bg-gray-900 border border-gray-700 rounded-lg shadow-xl overflow-hidden z-40 animate-fade-in">
                            {['zh-CN', 'zh-TW', 'en', 'ja', 'es'].map(l => (
                                <button key={l} onClick={() => { setLang(l); setIsLangMenuOpen(false); }} className={`block w-full text-left px-4 py-2 text-sm hover:bg-gray-800 transition-colors ${lang === l ? 'text-indigo-400 font-bold' : 'text-gray-300'}`}>
                                    {l === 'zh-CN' ? '简体中文' : l === 'zh-TW' ? '繁體中文' : l === 'en' ? 'English' : l === 'ja' ? '日本語' : 'Español'}
                                </button>
                            ))}
                        </div>
                    </>
                )}
            </div>
        </div>

        {/* Left Sidebar (Project Manager) */}
        {showProjectPanel && (
            <ProjectSidebar 
                currentData={data}
                currentProjectName={currentProjectName}
                onLoad={loadProjectData}
                onNew={handleNewProject}
                onClose={() => setShowProjectPanel(false)}
                lang={lang}
            />
        )}

        {/* Export Modal */}
        {showExportModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in">
                <div className="bg-gray-900 border border-gray-700 p-6 rounded-2xl shadow-2xl w-96 transform scale-100 transition-all ring-1 ring-white/10">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-xl font-bold text-white flex items-center gap-2">
                             <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 text-indigo-400">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5m8.25 3v6.75m0 0l-3-3m3 3l3-3M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
                             </svg>
                            {t.export.modalTitle}
                        </h3>
                        <button onClick={() => setShowExportModal(false)} className="text-gray-500 hover:text-white transition-colors">✕</button>
                    </div>
                    
                    <div className="bg-gray-800/50 rounded-xl p-4 mb-6 border border-gray-700/50 space-y-3">
                         <p className="text-sm text-gray-300 leading-relaxed">
                            {t.export.desc}
                        </p>
                        <input 
                            type="password" 
                            value={exportPassword}
                            onChange={e => setExportPassword(e.target.value)}
                            placeholder={t.export.pwdPlaceholder}
                            className="w-full bg-gray-950 border border-gray-700 rounded-lg p-2 text-white focus:border-indigo-500 outline-none text-center tracking-widest placeholder-gray-600 text-sm"
                        />
                    </div>
                    
                    <div className="flex flex-col gap-3">
                        <button 
                            onClick={() => handleExportReader(true)} 
                            className="w-full py-3 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white rounded-xl font-bold shadow-lg shadow-rose-900/30 transition-all flex items-center justify-center gap-2"
                        >
                            <span>🔒</span> {t.export.btnEncrypted}
                        </button>
                         <button 
                            onClick={() => handleExportReader(false)} 
                            className="w-full py-3 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl font-bold border border-gray-600 transition-all flex items-center justify-center gap-2"
                        >
                            <span>🌍</span> {t.export.btnPublic}
                        </button>
                    </div>
                </div>
            </div>
        )}

        <GraphCanvas 
            data={data}
            selectedNodeId={selectedId}
            onNodeClick={handleNodeClick}
            onLinkClick={handleLinkClick}
            width={dim.w}
            height={dim.h}
        />

        {selectedId && selectedNode && (
            <Sidebar 
                node={selectedNode}
                nodeContent={nodeContent}
                allNodes={data.nodes}
                links={data.links}
                onUpdate={updateNode}
                onDelete={deleteNode}
                onAttachFile={handleAttachFile}
                onLink={linkNodes}
                onUnlink={unlinkNodes}
                onCreateChild={createChildNode}
                onClose={() => setSelectedId(null)}
                lang={lang}
            />
        )}
    </div>
  );
};

export default App;