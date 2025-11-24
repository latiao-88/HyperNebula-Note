
import { GraphData } from "../types";

export const getExportTemplate = (data: GraphData, password?: string) => {
  let dataScript = '';
  let loginStyle = '';
  let initScript = '';

  if (password) {
      // Encrypted Mode
      // @ts-ignore
      const encrypted = CryptoJS.AES.encrypt(JSON.stringify(data), password).toString();
      dataScript = `const encryptedData = "${encrypted}"; let graphData = null;`;
      loginStyle = 'display: flex;';
      initScript = `
        function decrypt() {
          const pwd = document.getElementById('password-input').value;
          try {
            const bytes = CryptoJS.AES.decrypt(encryptedData, pwd);
            const decryptedStr = bytes.toString(CryptoJS.enc.Utf8);
            if (!decryptedStr) throw new Error("密码错误");
            
            graphData = JSON.parse(decryptedStr);
            document.getElementById('login-overlay').style.display = 'none';
            initGraph();
          } catch (e) {
            document.getElementById('error-msg').innerText = "密码错误或数据损坏";
          }
        }
      `;
  } else {
      // Public Mode (No Encryption)
      dataScript = `let graphData = ${JSON.stringify(data)};`;
      loginStyle = 'display: none;';
      initScript = `
        // Auto-init for public mode
        window.onload = function() { initGraph(); };
      `;
  }

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Neurite Graph - Reader Mode</title>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/crypto-js/4.2.0/crypto-js.min.js"></script>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { background-color: #030712; color: #e2e8f0; overflow: hidden; margin: 0; font-family: sans-serif; }
    #login-overlay { position: fixed; inset: 0; background: #030712; z-index: 100; ${loginStyle} flex-direction: column; align-items: center; justify-content: center; }
    #graph-container { width: 100vw; height: 100vh; }
    #sidebar { 
      position: fixed; top: 20px; right: 20px; width: 400px; max-height: 90vh; 
      background: rgba(17, 24, 39, 0.95); border: 1px solid #374151; border-radius: 12px; 
      padding: 20px; transform: translateX(120%); transition: transform 0.3s ease; 
      display: flex; flex-direction: column; backdrop-filter: blur(10px);
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
    }
    #sidebar.open { transform: translateX(0); }
    .content-area { overflow-y: auto; flex: 1; margin-top: 10px; padding-right: 5px; }
    ::-webkit-scrollbar { width: 6px; }
    ::-webkit-scrollbar-track { background: #1f2937; }
    ::-webkit-scrollbar-thumb { background: #4b5563; border-radius: 3px; }
    .highlight-anchor { background-color: #facc15; color: black; border-bottom: 2px solid red; font-weight: bold; }
  </style>
</head>
<body>

  <div id="login-overlay">
    <div class="text-center space-y-4">
      <h1 class="text-3xl font-bold text-blue-500">🔒 加密图谱</h1>
      <p class="text-gray-400">请输入密码以查看内容</p>
      <input type="password" id="password-input" class="px-4 py-2 rounded bg-gray-800 border border-gray-700 text-white focus:border-blue-500 outline-none" placeholder="输入密码..." />
      <button onclick="decrypt()" class="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded font-bold transition">解锁</button>
      <p id="error-msg" class="text-red-500 text-sm h-5"></p>
    </div>
  </div>

  <div id="graph-container"></div>

  <div id="sidebar">
    <div class="flex justify-between items-center border-b border-gray-700 pb-3 mb-3">
      <h2 id="node-title" class="text-xl font-bold text-blue-400 truncate"></h2>
      <button onclick="closeSidebar()" class="text-gray-400 hover:text-white">✕</button>
    </div>
    <div id="node-content" class="content-area text-sm leading-relaxed text-gray-300"></div>
  </div>

  <script>
    ${dataScript}
    let simulation = null;
    let selectedNodeId = null;

    ${initScript}

    function closeSidebar() {
      document.getElementById('sidebar').classList.remove('open');
      selectedNodeId = null;
      updateHighlight();
    }

    function updateHighlight() {
       // Identify connected nodes
       const connectedIds = new Set();
       if (selectedNodeId) {
           connectedIds.add(selectedNodeId);
           graphData.links.forEach(l => {
               const s = l.source.id || l.source;
               const t = l.target.id || l.target;
               if (s === selectedNodeId) connectedIds.add(t);
               if (t === selectedNodeId) connectedIds.add(s);
           });
       }

       d3.selectAll('circle')
         .attr('opacity', d => {
            if(!selectedNodeId) return 1;
            return connectedIds.has(d.id) ? 1 : 0.4; 
         })
         .attr('stroke', d => d.id === selectedNodeId ? '#fff' : '#1e293b')
         .attr('stroke-width', d => d.id === selectedNodeId ? 4 : 2);
       
       d3.selectAll('line').attr('stroke-opacity', l => {
           if(!selectedNodeId) return 0.6;
           const s = l.source.id || l.source;
           const t = l.target.id || l.target;
           // Keep lines opaque if they connect to selected node
           return (s === selectedNodeId || t === selectedNodeId) ? 0.8 : 0.1;
       });

       d3.selectAll('text').attr('opacity', d => {
            if(!selectedNodeId) return 1;
            return connectedIds.has(d.id) ? 1 : 0.5;
       });
    }

    function initGraph() {
      const width = window.innerWidth;
      const height = window.innerHeight;
      
      const svg = d3.select("#graph-container").append("svg")
        .attr("width", width)
        .attr("height", height)
        .style("background", "#030712")
        .on("click", closeSidebar);

      const g = svg.append("g");

      svg.call(d3.zoom().scaleExtent([0.1, 4]).on("zoom", (e) => g.attr("transform", e.transform)));

      simulation = d3.forceSimulation(graphData.nodes)
        .force("link", d3.forceLink(graphData.links).id(d => d.id).distance(150))
        .force("charge", d3.forceManyBody().strength(-500))
        .force("center", d3.forceCenter(width / 2, height / 2))
        .force("collide", d3.forceCollide().radius(d => (d.radius || 18) + 10));

      const link = g.append("g").selectAll("line")
        .data(graphData.links)
        .join("line")
        .attr("stroke", "#94a3b8")
        .attr("stroke-width", 2.5)
        .attr("stroke-opacity", 0.6);

      const node = g.append("g").selectAll("g")
        .data(graphData.nodes)
        .join("g")
        .call(d3.drag()
          .on("start", (event, d) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x; d.fy = d.y;
          })
          .on("drag", (event, d) => { d.fx = event.x; d.fy = event.y; })
          .on("end", (event, d) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null; d.fy = null;
          })
        );

      node.append("circle")
        .attr("r", d => d.radius || (d.type === 'root' ? 28 : 18))
        .attr("fill", d => d.color || '#3b82f6')
        .attr("stroke", "#1e293b")
        .attr("stroke-width", 2)
        .style("cursor", "pointer")
        .on("click", (event, d) => {
          event.stopPropagation();
          selectedNodeId = d.id;
          
          // Update Sidebar
          document.getElementById('node-title').innerText = d.name;
          const contentEl = document.getElementById('node-content');
          contentEl.innerHTML = d.content || '<p class="italic text-gray-500">暂无内容</p>';
          document.getElementById('sidebar').classList.add('open');
          
          // Anchor Scroll
          if (d.anchorText && d.anchorScrollProp) {
              setTimeout(() => {
                  const targetTop = d.anchorScrollProp * (contentEl.scrollHeight - contentEl.clientHeight);
                  contentEl.scrollTo({ top: targetTop, behavior: 'auto' });
                  // Highlight
                  if (window.find) {
                      window.find(d.anchorText, false, false, true, false, false, false);
                      const sel = window.getSelection();
                      if (sel.rangeCount) {
                          const range = sel.getRangeAt(0);
                          const span = document.createElement('span');
                          span.className = 'highlight-anchor';
                          range.surroundContents(span);
                          span.scrollIntoView({ block: 'center' });
                          sel.removeAllRanges();
                      }
                  }
              }, 300);
          }

          updateHighlight();
        });

      node.append("text")
        .text(d => d.name)
        .attr("x", d => d.labelPosition === 'inside' ? 0 : (d.radius || 18) + 5)
        .attr("y", d => d.labelPosition === 'inside' ? 4 : 5)
        .attr("text-anchor", d => d.labelPosition === 'inside' ? 'middle' : 'start')
        .attr("fill", d => d.labelPosition === 'inside' ? "#ffffff" : "#e2e8f0")
        .style("font-size", d => d.labelPosition === 'inside' ? Math.min(12, (d.radius || 18)/2) + "px" : "12px")
        .style("pointer-events", "none")
        .style("text-shadow", "0 2px 4px black");

      simulation.on("tick", () => {
        link
          .attr("x1", d => d.source.x)
          .attr("y1", d => d.source.y)
          .attr("x2", d => d.target.x)
          .attr("y2", d => d.target.y);
        node.attr("transform", d => \`translate(\${d.x},\${d.y})\`);
      });
    }
  </script>
</body>
</html>
  `;
};
