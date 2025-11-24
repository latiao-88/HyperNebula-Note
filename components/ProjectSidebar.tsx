
import React, { useEffect, useState } from 'react';
import { GraphData } from '../types';
import { translations } from '../utils/i18n';

interface ProjectSidebarProps {
  currentData: GraphData;
  currentProjectName: string | null;
  onLoad: (data: GraphData, name: string) => void;
  onNew: () => void;
  onClose: () => void;
  lang?: string;
}

interface SavedProject {
  name: string;
  date: string;
  data: GraphData;
}

const ProjectSidebar: React.FC<ProjectSidebarProps> = ({ 
    currentData, 
    currentProjectName,
    onLoad, 
    onNew, 
    onClose,
    lang = 'zh-CN'
}) => {
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [newName, setNewName] = useState('');
  const [isConfirmingNew, setIsConfirmingNew] = useState(false);
  const [deletingName, setDeletingName] = useState<string | null>(null);

  // Get current language translations
  const t = translations[lang as keyof typeof translations] || translations['zh-CN'];

  useEffect(() => {
    const saved = localStorage.getItem('neurite_projects');
    if (saved) {
      try {
        setProjects(JSON.parse(saved));
      } catch(e) { console.error(e); }
    }
  }, []);

  const saveProjectsToStorage = (newList: SavedProject[]) => {
    localStorage.setItem('neurite_projects', JSON.stringify(newList));
    setProjects(newList);
  };

  const getCleanData = (): GraphData => ({
        nodes: currentData.nodes.map(n => ({
            id: n.id,
            name: n.name,
            type: n.type,
            content: n.content,
            kind: n.kind,
            color: n.color,
            radius: n.radius,
            labelPosition: n.labelPosition,
            anchorText: n.anchorText,
            anchorScrollProp: n.anchorScrollProp,
            x: 0, y: 0 
        })),
        links: currentData.links.map(l => ({
            source: typeof l.source === 'object' ? (l.source as any).id : l.source,
            target: typeof l.target === 'object' ? (l.target as any).id : l.target
        }))
  });

  const performSave = (nameToSave: string, confirmOverwrite: boolean) => {
    const cleanData = getCleanData();
    const newProject: SavedProject = {
        name: nameToSave,
        date: new Date().toLocaleString(),
        data: cleanData
    };

    const existingIdx = projects.findIndex(p => p.name === nameToSave);
    let newList;
    if (existingIdx >= 0) {
        if (confirmOverwrite && !window.confirm(`项目 "${nameToSave}" 已存在，要覆盖吗？`)) return;
        newList = [...projects];
        newList[existingIdx] = newProject;
    } else {
        newList = [newProject, ...projects];
    }

    saveProjectsToStorage(newList);
    onLoad(cleanData, nameToSave);
    alert("保存成功！");
  };

  const handleSaveNew = () => {
    if (!newName.trim()) return alert("请输入项目名称");
    performSave(newName, true);
    setNewName('');
  };

  const handleUpdateCurrent = () => {
      if (!currentProjectName) return;
      performSave(currentProjectName, false);
  };

  const handleDelete = (name: string) => {
      const newList = projects.filter(p => p.name !== name);
      saveProjectsToStorage(newList);
      setDeletingName(null);
  };

  const handleNewClick = () => {
      if (isConfirmingNew) {
          onNew();
          setIsConfirmingNew(false);
      } else {
          setIsConfirmingNew(true);
          setTimeout(() => setIsConfirmingNew(false), 3000);
      }
  };

  // --- Backup Logic ---
  const handleExportJSON = () => {
    const cleanData = getCleanData();
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(cleanData));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", (currentProjectName || "graph_backup") + ".json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (!json.nodes || !json.links) throw new Error("Invalid Format");
        onLoad(json, file.name.replace('.json', ''));
        alert("导入成功！");
      } catch (err) {
        alert("无效的 JSON 文件");
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // reset
  };

  return (
    <div className="fixed top-0 left-0 h-full w-80 bg-gray-950/95 backdrop-blur-xl border-r border-gray-800 z-40 flex flex-col shadow-2xl animate-fade-in-left ring-1 ring-white/5">
      <div className="p-6 border-b border-white/5 flex justify-between items-center bg-gray-900/50">
        <h2 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-400">{t.project.title}</h2>
        <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors p-1 rounded-full hover:bg-white/10">✕</button>
      </div>

      {/* New Project Button - Modern Dashed Style */}
      <div className="p-6">
          <button 
            onClick={handleNewClick}
            className={`w-full py-3 rounded-xl border-2 border-dashed font-medium transition-all duration-300 flex items-center justify-center gap-2 group ${
                isConfirmingNew 
                ? 'border-rose-500 text-rose-500 bg-rose-500/10' 
                : 'border-gray-700 text-gray-400 hover:border-emerald-400 hover:text-emerald-400 hover:bg-emerald-400/5'
            }`}
          >
            {isConfirmingNew ? (
                <span className="animate-pulse font-bold">{t.project.confirmClear}</span>
            ) : (
                <>
                    <span className="text-lg opacity-50 group-hover:opacity-100 transition-opacity">+</span> 
                    {t.project.newProject}
                </>
            )}
          </button>
      </div>

      {/* Save Area */}
      <div className="px-6 pb-6 border-b border-white/5">
        <div className="text-[10px] text-gray-500 mb-3 uppercase font-bold tracking-widest">{t.project.save}</div>
        
        {currentProjectName && (
             <button 
                onClick={handleUpdateCurrent}
                className="w-full mb-4 bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 text-indigo-300 py-2.5 rounded-lg font-bold flex items-center justify-center gap-2 transition-all duration-200 hover:shadow-[0_0_15px_rgba(99,102,241,0.3)]"
             >
                <span>💾</span> {t.project.update} "{currentProjectName}"
             </button>
        )}

        <div className="flex gap-2">
            <input 
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t.project.saveAs}
                className="flex-1 bg-black/40 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:border-indigo-500 focus:bg-black/60 outline-none transition-all"
            />
            <button onClick={handleSaveNew} className="bg-gray-800 hover:bg-gray-700 border border-gray-600 text-gray-300 px-4 py-2 rounded-lg text-xs font-bold transition-all">
                {t.project.save}
            </button>
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
        {projects.length === 0 && <div className="text-center text-gray-600 text-xs py-10">{t.project.empty}</div>}
        {projects.map(p => {
            const isDeleting = deletingName === p.name;
            return (
            <div key={p.name} className={`p-4 rounded-xl border group transition-all duration-200 relative overflow-hidden ${
                p.name === currentProjectName 
                ? 'bg-gradient-to-r from-indigo-900/20 to-transparent border-indigo-500/50 border-l-2 border-l-indigo-400' 
                : 'bg-gray-900/40 hover:bg-gray-800/60 border-white/5 hover:border-white/10'
            }`}>
                <div className="flex justify-between items-start mb-2 relative z-10">
                    <h3 className={`font-bold truncate text-sm flex-1 mr-2 ${p.name === currentProjectName ? 'text-indigo-300' : 'text-gray-300 group-hover:text-white'}`}>{p.name}</h3>
                    <button 
                        onClick={(e) => { 
                            e.stopPropagation(); 
                            if (isDeleting) {
                                handleDelete(p.name);
                            } else {
                                setDeletingName(p.name);
                                setTimeout(() => setDeletingName(null), 3000);
                            }
                        }} 
                        className={`transition-all transform text-xs font-bold px-2 py-1 rounded cursor-pointer border ${
                            isDeleting 
                            ? 'text-white bg-rose-600 border-rose-500 opacity-100 scale-100 shadow-lg' 
                            : 'text-gray-600 border-transparent hover:text-rose-400 opacity-0 group-hover:opacity-100 scale-90 hover:scale-100'
                        }`}
                        title={t.project.delete}
                    >
                        {isDeleting ? t.project.confirmDelete : '🗑'}
                    </button>
                </div>
                <div className="text-[10px] text-gray-500 mb-3 font-mono relative z-10">{p.date}</div>
                <div className="flex gap-2 relative z-10">
                    <button 
                        onClick={() => onLoad(p.data, p.name)}
                        className="flex-1 bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white border border-white/5 rounded-lg py-1.5 text-xs font-medium transition-all"
                    >
                        {t.project.load}
                    </button>
                </div>
            </div>
            );
        })}
      </div>

      {/* Backup Section */}
      <div className="p-4 border-t border-white/5 bg-gray-900/30">
        <div className="text-[10px] text-gray-500 mb-2 uppercase font-bold tracking-widest">📦 {t.project.backup}</div>
        <div className="flex gap-2">
            <button 
                onClick={handleExportJSON}
                className="flex-1 bg-gray-800 hover:bg-gray-700 border border-gray-600 text-gray-300 py-2 rounded-lg text-xs font-bold transition-all"
            >
                {t.project.exportJson}
            </button>
            <label className="flex-1 bg-gray-800 hover:bg-gray-700 border border-gray-600 text-gray-300 py-2 rounded-lg text-xs font-bold transition-all text-center cursor-pointer hover:bg-gray-700">
                {t.project.importJson}
                <input type="file" accept=".json" className="hidden" onChange={handleImportJSON} />
            </label>
        </div>
      </div>
    </div>
  );
};

export default ProjectSidebar;
