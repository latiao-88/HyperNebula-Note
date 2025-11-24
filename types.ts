
export interface AIAnalysisResult {
  summary: string;
  tags: string[];
  suggestedConnections: string[];
}

export interface GraphNode {
  id: string;
  name: string;
  type: 'node' | 'file' | 'root' | 'directory';
  content?: string; 
  
  // File
  fileRef?: File;
  kind?: string; 
  color?: string;
  radius?: number; // Custom size
  labelPosition?: 'inside' | 'outside'; // Text position

  // Anchor
  anchorText?: string;
  anchorScrollProp?: number; 

  // D3 State
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  fx?: number | null;
  fy?: number | null;
}

export interface GraphLink {
  source: string | GraphNode;
  target: string | GraphNode;
  value?: number;
}

export interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
}

export interface FileContentResult {
  content: string;
}
