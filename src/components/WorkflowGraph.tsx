import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { ExtractedWorkflow, WorkflowNode, WorkflowEdge } from '../services/geminiService';

interface Props {
  workflow: ExtractedWorkflow;
}

export const WorkflowGraph: React.FC<Props> = ({ workflow }) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || !workflow.nodes.length) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const width = svgRef.current.clientWidth;
    const height = 600;
    
    const g = svg.append("g");

    // Zoom behavior
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on("zoom", (event) => {
        g.attr("transform", event.transform);
      });

    svg.call(zoom);

    // Arrow marker
    svg.append("defs").append("marker")
      .attr("id", "arrowhead")
      .attr("viewBox", "-0 -5 10 10")
      .attr("refX", 25)
      .attr("refY", 0)
      .attr("orient", "auto")
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("xoverflow", "visible")
      .append("svg:path")
      .attr("d", "M 0,-5 L 10 ,0 L 0,5")
      .attr("fill", "#8458B3") // Purple Pain
      .style("stroke", "none");

    const nodeIds = new Set(workflow.nodes.map(n => n.id));
    const validLinks = workflow.edges
      .map(e => ({ ...e, source: e.from, target: e.to }))
      .filter(e => nodeIds.has(e.source) && nodeIds.has(e.target));

    const simulation = d3.forceSimulation<any>(workflow.nodes)
      .force("link", d3.forceLink<any, any>(validLinks).id(d => d.id).distance(150))
      .force("charge", d3.forceManyBody().strength(-1000))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collision", d3.forceCollide().radius(80));

    const link = g.append("g")
      .selectAll("line")
      .data(validLinks)
      .enter().append("line")
      .attr("stroke", "#d0bdf4") // Medium Purple
      .attr("stroke-width", 2)
      .attr("marker-end", "url(#arrowhead)");

    const linkText = g.append("g")
      .selectAll("text")
      .data(validLinks)
      .enter().append("text")
      .attr("font-size", "10px")
      .attr("font-weight", "600")
      .attr("fill", "#a28089") // Heavy Purple
      .attr("text-anchor", "middle")
      .text(d => d.condition || "");

    const node = g.append("g")
      .selectAll("g")
      .data(workflow.nodes)
      .enter().append("g")
      .call(d3.drag<any, any>()
        .on("start", dragstarted)
        .on("drag", dragged)
        .on("end", dragended));

    node.append("rect")
      .attr("width", 140)
      .attr("height", 50)
      .attr("x", -70)
      .attr("y", -25)
      .attr("rx", d => d.type === 'decision' ? 0 : 12)
      .attr("transform", d => d.type === 'decision' ? "rotate(45)" : "")
      .attr("fill", d => {
        switch (d.type) {
          case 'start': return '#e5eaf5'; // Freeze Purple
          case 'end': return '#a28089'; // Heavy Purple
          case 'decision': return '#a0d2eb'; // Ice Cold
          default: return '#d0bdf4'; // Medium Purple
        }
      })
      .attr("stroke", "#8458B3") // Purple Pain
      .attr("stroke-width", 2);

    node.append("text")
      .attr("dy", ".35em")
      .attr("text-anchor", "middle")
      .attr("font-size", "11px")
      .attr("font-weight", "800")
      .attr("fill", d => d.type === 'end' ? '#ffffff' : '#1e293b')
      .text(d => d.label.length > 20 ? d.label.substring(0, 17) + "..." : d.label);

    node.append("title")
      .text(d => `${d.label}\n${d.description}`);

    simulation.on("tick", () => {
      link
        .attr("x1", (d: any) => d.source.x)
        .attr("y1", (d: any) => d.source.y)
        .attr("x2", (d: any) => d.target.x)
        .attr("y2", (d: any) => d.target.y);

      linkText
        .attr("x", (d: any) => (d.source.x + d.target.x) / 2)
        .attr("y", (d: any) => (d.source.y + d.target.y) / 2 - 10);

      node
        .attr("transform", (d: any) => `translate(${d.x},${d.y})`);
    });

    function dragstarted(event: any) {
      if (!event.active) simulation.alphaTarget(0.3).restart();
      event.subject.fx = event.subject.x;
      event.subject.fy = event.subject.y;
    }

    function dragged(event: any) {
      event.subject.fx = event.x;
      event.subject.fy = event.y;
    }

    function dragended(event: any) {
      if (!event.active) simulation.alphaTarget(0);
      event.subject.fx = null;
      event.subject.fy = null;
    }

  }, [workflow]);

  return (
    <div className="w-full h-[600px] border border-medium-purple/20 rounded-[2rem] bg-freeze-purple/10 overflow-hidden relative">
      <div className="absolute top-6 left-6 z-10 flex flex-col gap-3">
        <div className="flex items-center gap-4 text-[10px] font-black text-heavy-purple uppercase tracking-widest bg-white/80 backdrop-blur-sm p-4 rounded-2xl border border-medium-purple/10 shadow-sm">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full bg-freeze-purple border-2 border-purple-pain" /> Start
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-md bg-medium-purple border-2 border-purple-pain" /> Step
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 bg-ice-cold border-2 border-purple-pain rotate-45" /> Decision
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full bg-heavy-purple border-2 border-purple-pain" /> End
          </div>
        </div>
      </div>
      <svg ref={svgRef} className="w-full h-full cursor-move" />
    </div>
  );
};
