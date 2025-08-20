// Figma Spacing Inspector Plugin
// Analyzes spacing between components in selected frames

interface SpacingData {
  id: string;
  name: string;
  type: 'auto-layout' | 'manual' | 'padding';
  value: number;
  direction: 'horizontal' | 'vertical' | 'all';
  components: string[];
  nodeIds: string[];
}

interface SpacingAnalysis {
  spacings: SpacingData[];
  summary: {
    mostCommon: Array<{ value: number; count: number }>;
    outliers: number[];
    totalSpacings: number;
  };
}

figma.showUI(__html__, { width: 400, height: 600 });

figma.ui.onmessage = (msg: { type: string; nodeId?: string }) => {
  if (msg.type === 'analyze-spacing') {
    const selection = figma.currentPage.selection;
    
    if (selection.length === 0) {
      figma.ui.postMessage({ 
        type: 'error', 
        message: 'Please select a frame or component to analyze' 
      });
      return;
    }

    const targetNode = selection[0];
    
    if (targetNode.type !== 'FRAME' && targetNode.type !== 'COMPONENT' && targetNode.type !== 'INSTANCE') {
      figma.ui.postMessage({ 
        type: 'error', 
        message: 'Please select a frame, component, or instance' 
      });
      return;
    }

    const analysis = analyzeSpacing(targetNode as FrameNode);
    currentSpacingData = analysis;
    figma.ui.postMessage({ type: 'spacing-data', data: analysis });
  }

  if (msg.type === 'highlight-spacing' && msg.nodeId) {
    highlightSpacing(msg.nodeId);
  }

  if (msg.type === 'close') {
    figma.closePlugin();
  }
};

function analyzeSpacing(frame: FrameNode): SpacingAnalysis {
  const spacings: SpacingData[] = [];
  const children = frame.children.filter(child => 
    child.type !== 'GROUP' && child.visible !== false
  );

  // Analyze auto-layout spacing
  if (frame.layoutMode !== 'NONE' && frame.itemSpacing !== undefined) {
    spacings.push({
      id: `auto-${frame.id}`,
      name: `${frame.name} auto-layout`,
      type: 'auto-layout',
      value: frame.itemSpacing,
      direction: frame.layoutMode === 'HORIZONTAL' ? 'horizontal' : 'vertical',
      components: children.map(child => child.name),
      nodeIds: [frame.id]
    });
  }

  // Analyze manual spacing between adjacent components
  for (let i = 0; i < children.length - 1; i++) {
    const current = children[i];
    const next = children[i + 1];
    
    if (!current.absoluteBoundingBox || !next.absoluteBoundingBox) continue;

    const currentBox = current.absoluteBoundingBox;
    const nextBox = next.absoluteBoundingBox;

    // Calculate horizontal gap
    const horizontalGap = Math.max(0, 
      Math.min(nextBox.x - (currentBox.x + currentBox.width),
               (currentBox.x + currentBox.width) - nextBox.x)
    );

    // Calculate vertical gap
    const verticalGap = Math.max(0,
      Math.min(nextBox.y - (currentBox.y + currentBox.height),
               (currentBox.y + currentBox.height) - nextBox.y)
    );

    if (horizontalGap > 0) {
      spacings.push({
        id: `h-${current.id}-${next.id}`,
        name: `${current.name} → ${next.name}`,
        type: 'manual',
        value: Math.round(horizontalGap),
        direction: 'horizontal',
        components: [current.name, next.name],
        nodeIds: [current.id, next.id]
      });
    }

    if (verticalGap > 0) {
      spacings.push({
        id: `v-${current.id}-${next.id}`,
        name: `${current.name} ↓ ${next.name}`,
        type: 'manual',
        value: Math.round(verticalGap),
        direction: 'vertical',
        components: [current.name, next.name],
        nodeIds: [current.id, next.id]
      });
    }
  }

  // Analyze padding (frame edges to children)
  if (children.length > 0 && frame.absoluteBoundingBox) {
    const frameBox = frame.absoluteBoundingBox;
    
    children.forEach(child => {
      if (!child.absoluteBoundingBox) return;
      
      const childBox = child.absoluteBoundingBox;
      
      // Top padding
      const topPadding = childBox.y - frameBox.y;
      if (topPadding > 0) {
        spacings.push({
          id: `pad-top-${child.id}`,
          name: `${frame.name} top padding → ${child.name}`,
          type: 'padding',
          value: Math.round(topPadding),
          direction: 'vertical',
          components: [frame.name, child.name],
          nodeIds: [frame.id, child.id]
        });
      }

      // Left padding
      const leftPadding = childBox.x - frameBox.x;
      if (leftPadding > 0) {
        spacings.push({
          id: `pad-left-${child.id}`,
          name: `${frame.name} left padding → ${child.name}`,
          type: 'padding',
          value: Math.round(leftPadding),
          direction: 'horizontal',
          components: [frame.name, child.name],
          nodeIds: [frame.id, child.id]
        });
      }
    });
  }

  // Generate summary
  const values = spacings.map(s => s.value);
  const valueCounts = values.reduce((acc, val) => {
    acc[val] = (acc[val] || 0) + 1;
    return acc;
  }, {} as Record<number, number>);

  const mostCommon = Object.entries(valueCounts)
    .map(([value, count]) => ({ value: parseInt(value), count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const outliers = values.filter(val => valueCounts[val] === 1);

  return {
    spacings,
    summary: {
      mostCommon,
      outliers,
      totalSpacings: spacings.length
    }
  };
}

let currentSpacingData: SpacingAnalysis | null = null;

function highlightSpacing(spacingId: string) {
  if (!currentSpacingData) return;
  
  const spacing = currentSpacingData.spacings.find(s => s.id === spacingId);
  if (!spacing) return;

  // Find the nodes by ID and select them
  const nodes: SceneNode[] = [];
  spacing.nodeIds.forEach(nodeId => {
    const node = figma.getNodeById(nodeId) as SceneNode;
    if (node) {
      nodes.push(node);
    }
  });

  if (nodes.length > 0) {
    figma.currentPage.selection = nodes;
    figma.viewport.scrollAndZoomIntoView(nodes);
    
    // Send feedback to UI
    figma.ui.postMessage({ 
      type: 'highlighted', 
      message: `Selected ${nodes.length} component${nodes.length > 1 ? 's' : ''} for "${spacing.name}"` 
    });
  }
}
