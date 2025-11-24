
import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { GraphData, GraphNode, GraphLink } from '../types';

interface GraphCanvasProps {
  data: GraphData;
  selectedNodeId: string | null;
  onNodeClick: (node: GraphNode) => void;
  onLinkClick: (node: GraphNode) => void;
  width: number;
  height: number;
}

const GraphCanvas: React.FC<GraphCanvasProps> = ({ 
  data, selectedNodeId, onNodeClick, onLinkClick, width, height 
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const simulationRef = useRef<d3.Simulation<GraphNode, GraphLink> | null>(null);

  const centerX = selectedNodeId ? width * 0.35 : width / 2;
  const centerY = height / 2;

  useEffect(() => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();
    const container = svg.append("g");
    const zoom = d3.zoom<SVGSVGElement, unknown>().scaleExtent([0.1, 4]).on("zoom", (event) => container.attr("transform", event.transform));
    svg.call(zoom);

    const nodes = data.nodes.map(d => ({ ...d }));
    const links = data.links.map(d => ({ ...d }));

    const connectedNodeIds = new Set<string>();
    if (selectedNodeId) {
        links.forEach((l: any) => {
            const s = typeof l.source === 'object' ? l.source.id : l.source;
            const t = typeof l.target === 'object' ? l.target.id : l.target;
            if (s === selectedNodeId) connectedNodeIds.add(t);
            if (t === selectedNodeId) connectedNodeIds.add(s);
        });
    }

    const simulation = d3.forceSimulation(nodes)
      .force("link", d3.forceLink(links).id((d: any) => d.id).distance(150))
      .force("charge", d3.forceManyBody().strength(-500))
      .force("center", d3.forceCenter(centerX, centerY).strength(0.1)) 
      .force("collide", d3.forceCollide().radius((d: any) => (d.radius || (d.type === 'root' ? 28 : 18)) + 20));
    simulationRef.current = simulation;

    const link = container.append("g").selectAll("line").data(links).join("line")
      .attr("stroke", "#94a3b8")
      .attr("stroke-width", 3)
      .attr("stroke-opacity", (d: any) => {
         if (!selectedNodeId) return 0.6;
         const s = typeof d.source === 'object' ? d.source.id : d.source;
         const t = typeof d.target === 'object' ? d.target.id : d.target;
         return (s === selectedNodeId || t === selectedNodeId) ? 0.8 : 0.1; 
      });

    const node = container.append("g").selectAll("g").data(nodes).join("g")
      .attr("opacity", (d: any) => {
          if (!selectedNodeId) return 1;
          const isSelected = d.id === selectedNodeId;
          const isConnected = connectedNodeIds.has(d.id);
          return (isSelected || isConnected) ? 1 : 0.4;
      })
      .call(d3.drag<any, any>()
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
      .attr("r", (d: any) => d.radius || (d.type === 'root' ? 28 : 18))
      .attr("fill", (d: any) => d.color || '#f59e0b')
      .attr("stroke", (d: any) => d.id === selectedNodeId ? "#ffffff" : "#1e293b")
      .attr("stroke-width", (d: any) => d.id === selectedNodeId ? 4 : 2)
      .style("cursor", "pointer")
      .on("click", (event, d) => {
        event.stopPropagation();
        if (event.shiftKey) {
            const original = data.nodes.find(n => n.id === d.id);
            if (original) onLinkClick(original);
        } else {
            const original = data.nodes.find(n => n.id === d.id);
            if (original) onNodeClick(original);
        }
      });

    node.append("text")
      .text((d: any) => d.name)
      .attr("x", (d: any) => d.labelPosition === 'inside' ? 0 : (d.radius || 18) + 5)
      .attr("y", (d: any) => d.labelPosition === 'inside' ? 4 : 6)
      .attr("text-anchor", (d: any) => d.labelPosition === 'inside' ? 'middle' : 'start')
      .attr("fill", (d: any) => d.labelPosition === 'inside' ? "#ffffff" : "#e2e8f0")
      .attr("font-size", (d: any) => d.labelPosition === 'inside' ? Math.min(12, (d.radius || 18)/2) + "px" : "14px")
      .attr("font-weight", "bold")
      .style("pointer-events", "none")
      .style("text-shadow", "0 2px 4px rgba(0,0,0,0.9)")
      .attr("opacity", (d: any) => {
          if (!selectedNodeId) return 1;
          const isSelected = d.id === selectedNodeId;
          const isConnected = connectedNodeIds.has(d.id);
          return (isSelected || isConnected) ? 1 : 0.5; 
      });

    simulation.on("tick", () => {
      link.attr("x1", (d: any) => d.source.x).attr("y1", (d: any) => d.source.y).attr("x2", (d: any) => d.target.x).attr("y2", (d: any) => d.target.y);
      node.attr("transform", (d: any) => `translate(${d.x},${d.y})`);
    });

    return () => { simulation.stop(); };
  }, [data, width, height, selectedNodeId, onNodeClick, onLinkClick, centerX, centerY]);

  return <svg ref={svgRef} width={width} height={height} className="w-full h-full bg-gray-950 select-none transition-all duration-500 ease-in-out" onClick={() => onNodeClick(null as any)} />;
};

export default GraphCanvas;
