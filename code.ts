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
  parentName?: string;
  canModify: boolean;
  depth: number;
  hierarchy: string;
}

interface ComponentGroup {
  value: number;
  type: 'auto-layout' | 'manual' | 'padding';
  count: number;
  components: Array<{
    name: string;
    nodeId: string;
    parentName: string;
    spacingIds: string[];
    depth: number;
    hierarchy: string;
  }>;
  direction: 'horizontal' | 'vertical' | 'mixed';
}

interface SpacingAnalysis {
  spacings: SpacingData[];
  groups: ComponentGroup[];
  summary: {
    mostCommon: Array<{ value: number; count: number }>;
    outliers: number[];
    totalSpacings: number;
    totalComponents: number;
  };
}

figma.showUI(__html__, { width: 400, height: 600 });

figma.ui.onmessage = async (msg: { 
  type: string; 
  nodeId?: string; 
  groupValue?: number; 
  newSpacing?: number;
  nodeIds?: string[];
  newName?: string;
  nodeName?: string;
}) => {
  if (msg.type === 'analyze-spacing') {
    const selection = figma.currentPage.selection;
    
    if (selection.length === 0) {
      figma.ui.postMessage({ 
        type: 'error', 
        message: 'Please select a frame or component to analyze' 
      });
      return;
    }

    // Handle multiple selections
    const validNodes = selection.filter(node => 
      node.type === 'FRAME' || node.type === 'COMPONENT' || node.type === 'INSTANCE'
    );

    if (validNodes.length === 0) {
      figma.ui.postMessage({ 
        type: 'error', 
        message: 'Please select at least one frame, component, or instance' 
      });
      return;
    }

    // Analyze multiple frames and combine results
    const combinedAnalysis = analyzeMultipleFrames(validNodes as FrameNode[]);
    currentSpacingData = combinedAnalysis;
    figma.ui.postMessage({ type: 'spacing-data', data: combinedAnalysis });
  }

  if (msg.type === 'highlight-spacing' && msg.nodeId) {
    await highlightSpacing(msg.nodeId);
  }

  if (msg.type === 'highlight-group' && msg.nodeIds) {
    await highlightGroup(msg.nodeIds);
  }

  if (msg.type === 'modify-spacing' && msg.newSpacing !== undefined) {
    await modifySpacing(msg.nodeIds || [], msg.newSpacing);
  }

  if (msg.type === 'rename-node' && msg.nodeId && msg.newName) {
    console.log('Received rename message:', msg.nodeId, msg.newName);
    await renameNode(msg.nodeId, msg.newName);
  }

  if (msg.type === 'highlight-by-name' && msg.nodeName) {
    highlightByName(msg.nodeName);
  }

  if (msg.type === 'close') {
    figma.closePlugin();
  }
};

function analyzeSpacing(frame: FrameNode): SpacingAnalysis {
  const spacings: SpacingData[] = [];
  
  // Start recursive analysis from root level
  analyzeNodeRecursively(frame, spacings, 0, frame.name);

  // Generate component groups
  const groups = generateComponentGroups(spacings);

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

  const allNodeIds: string[] = [];
  spacings.forEach(s => allNodeIds.push(...s.nodeIds));
  const uniqueComponents = new Set(allNodeIds).size;

  return {
    spacings,
    groups,
    summary: {
      mostCommon,
      outliers,
      totalSpacings: spacings.length,
      totalComponents: uniqueComponents
    }
  };
}

function analyzeNodeRecursively(node: SceneNode, spacings: SpacingData[], depth: number, rootName: string) {
  // Only analyze frames, components, and instances that can have children
  if (node.type !== 'FRAME' && node.type !== 'COMPONENT' && node.type !== 'INSTANCE') {
    return;
  }

  const frame = node as FrameNode;
  const hierarchy = depth === 0 ? rootName : `${rootName} → ${frame.name}`;
  const children = frame.children.filter(child => 
    child.type !== 'GROUP' && child.visible !== false
  );

  // Analyze auto-layout spacing for this frame
  if (frame.layoutMode !== 'NONE' && frame.itemSpacing !== undefined) {
    spacings.push({
      id: `auto-${frame.id}-d${depth}`,
      name: `${frame.name} auto-layout`,
      type: 'auto-layout',
      value: frame.itemSpacing,
      direction: frame.layoutMode === 'HORIZONTAL' ? 'horizontal' : 'vertical',
      components: children.map(child => child.name),
      nodeIds: [frame.id],
      parentName: frame.name,
      canModify: true,
      depth: depth,
      hierarchy: hierarchy
    });
  }

  // Analyze manual spacing between adjacent components in this frame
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
        id: `h-${current.id}-${next.id}-d${depth}`,
        name: `${current.name} → ${next.name}`,
        type: 'manual',
        value: Math.round(horizontalGap),
        direction: 'horizontal',
        components: [current.name, next.name],
        nodeIds: [current.id, next.id],
        parentName: frame.name,
        canModify: false,
        depth: depth,
        hierarchy: hierarchy
      });
    }

    if (verticalGap > 0) {
      spacings.push({
        id: `v-${current.id}-${next.id}-d${depth}`,
        name: `${current.name} ↓ ${next.name}`,
        type: 'manual',
        value: Math.round(verticalGap),
        direction: 'vertical',
        components: [current.name, next.name],
        nodeIds: [current.id, next.id],
        parentName: frame.name,
        canModify: false,
        depth: depth,
        hierarchy: hierarchy
      });
    }
  }

  // Analyze padding (frame edges to children) for this frame
  if (children.length > 0 && frame.absoluteBoundingBox) {
    const frameBox = frame.absoluteBoundingBox;
    
    children.forEach(child => {
      if (!child.absoluteBoundingBox) return;
      
      const childBox = child.absoluteBoundingBox;
      
      // Top padding
      const topPadding = childBox.y - frameBox.y;
      if (topPadding > 0) {
        spacings.push({
          id: `pad-top-${child.id}-d${depth}`,
          name: `${frame.name} top padding → ${child.name}`,
          type: 'padding',
          value: Math.round(topPadding),
          direction: 'vertical',
          components: [frame.name, child.name],
          nodeIds: [frame.id, child.id],
          parentName: frame.name,
          canModify: true,
          depth: depth,
          hierarchy: hierarchy
        });
      }

      // Left padding
      const leftPadding = childBox.x - frameBox.x;
      if (leftPadding > 0) {
        spacings.push({
          id: `pad-left-${child.id}-d${depth}`,
          name: `${frame.name} left padding → ${child.name}`,
          type: 'padding',
          value: Math.round(leftPadding),
          direction: 'horizontal',
          components: [frame.name, child.name],
          nodeIds: [frame.id, child.id],
          parentName: frame.name,
          canModify: true,
          depth: depth,
          hierarchy: hierarchy
        });
      }
    });
  }

  // Recursively analyze all children that can contain spacing
  children.forEach(child => {
    if (child.type === 'FRAME' || child.type === 'COMPONENT' || child.type === 'INSTANCE') {
      analyzeNodeRecursively(child, spacings, depth + 1, rootName);
    }
  });
}

function generateComponentGroups(spacings: SpacingData[]): ComponentGroup[] {
  const groupMap = new Map<string, ComponentGroup>();

  spacings.forEach(spacing => {
    const key = `${spacing.value}-${spacing.type}`;
    
    if (!groupMap.has(key)) {
      groupMap.set(key, {
        value: spacing.value,
        type: spacing.type,
        count: 0,
        components: [],
        direction: spacing.direction as 'horizontal' | 'vertical' | 'mixed'
      });
    }

    const group = groupMap.get(key)!;
    group.count++;

    // Add components to group
    spacing.nodeIds.forEach((nodeId, index) => {
      const existingComponent = group.components.find(c => c.nodeId === nodeId);
      if (!existingComponent) {
        group.components.push({
          name: spacing.components[index] || 'Unknown',
          nodeId,
          parentName: spacing.parentName || 'Unknown',
          spacingIds: [spacing.id],
          depth: spacing.depth,
          hierarchy: spacing.hierarchy
        });
      } else {
        existingComponent.spacingIds.push(spacing.id);
        // Update to show the shallowest depth for this component
        if (spacing.depth < existingComponent.depth) {
          existingComponent.depth = spacing.depth;
          existingComponent.hierarchy = spacing.hierarchy;
        }
      }
    });

    // Update direction if mixed
    if (group.direction !== spacing.direction && group.direction !== 'mixed') {
      group.direction = 'mixed';
    }
  });

  return Array.from(groupMap.values()).sort((a, b) => b.count - a.count);
}

function analyzeMultipleFrames(frames: FrameNode[]): SpacingAnalysis {
  const allSpacings: SpacingData[] = [];
  
  // Analyze each frame and collect all spacings
  frames.forEach(frame => {
    const frameAnalysis = analyzeSpacing(frame);
    allSpacings.push(...frameAnalysis.spacings);
  });

  // Generate combined groups
  const combinedGroups = generateComponentGroups(allSpacings);

  // Generate combined summary
  const values = allSpacings.map(s => s.value);
  const valueCounts = values.reduce((acc, val) => {
    acc[val] = (acc[val] || 0) + 1;
    return acc;
  }, {} as Record<number, number>);

  const mostCommon = Object.entries(valueCounts)
    .map(([value, count]) => ({ value: parseInt(value), count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const outliers = values.filter(val => valueCounts[val] === 1);

  const allNodeIds: string[] = [];
  allSpacings.forEach(s => allNodeIds.push(...s.nodeIds));
  const uniqueComponents = new Set(allNodeIds).size;

  return {
    spacings: allSpacings,
    groups: combinedGroups,
    summary: {
      mostCommon,
      outliers,
      totalSpacings: allSpacings.length,
      totalComponents: uniqueComponents
    }
  };
}

let currentSpacingData: SpacingAnalysis | null = null;

async function highlightSpacing(spacingId: string) {
  if (!currentSpacingData) return;
  
  const spacing = currentSpacingData.spacings.find(s => s.id === spacingId);
  if (!spacing) return;

  // Find the nodes by ID and select them
  const nodes: SceneNode[] = [];
  for (const nodeId of spacing.nodeIds) {
    const node = await figma.getNodeByIdAsync(nodeId) as SceneNode;
    if (node) {
      nodes.push(node);
    }
  }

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

async function highlightGroup(nodeIds: string[]) {
  const nodes: SceneNode[] = [];
  for (const nodeId of nodeIds) {
    const node = await figma.getNodeByIdAsync(nodeId) as SceneNode;
    if (node) {
      nodes.push(node);
    }
  }

  if (nodes.length > 0) {
    figma.currentPage.selection = nodes;
    figma.viewport.scrollAndZoomIntoView(nodes);
    
    figma.ui.postMessage({ 
      type: 'highlighted', 
      message: `Selected ${nodes.length} component${nodes.length > 1 ? 's' : ''} in group` 
    });
  }
}

async function modifySpacing(nodeIds: string[], newSpacing: number) {
  let modifiedCount = 0;
  
  for (const nodeId of nodeIds) {
    const node = await figma.getNodeByIdAsync(nodeId);
    if (!node) continue;

    try {
      if (node.type === 'FRAME' || node.type === 'COMPONENT' || node.type === 'INSTANCE') {
        const frameNode = node as FrameNode;
        
        // Modify auto-layout spacing
        if (frameNode.layoutMode !== 'NONE') {
          frameNode.itemSpacing = newSpacing;
          modifiedCount++;
        }
        
        // Modify padding if it's a padding-related spacing
        if (frameNode.paddingLeft !== undefined) {
          frameNode.paddingLeft = newSpacing;
          frameNode.paddingRight = newSpacing;
          frameNode.paddingTop = newSpacing;
          frameNode.paddingBottom = newSpacing;
          modifiedCount++;
        }
      }
    } catch (error) {
      console.error('Error modifying spacing:', error);
    }
  }

  figma.ui.postMessage({ 
    type: 'spacing-modified', 
    message: `Modified spacing for ${modifiedCount} component${modifiedCount > 1 ? 's' : ''} to ${newSpacing}px` 
  });

  // Re-analyze to update the UI with new values
  if (figma.currentPage.selection.length > 0) {
    const targetNode = figma.currentPage.selection[0];
    if (targetNode.type === 'FRAME' || targetNode.type === 'COMPONENT' || targetNode.type === 'INSTANCE') {
      const analysis = analyzeSpacing(targetNode as FrameNode);
      currentSpacingData = analysis;
      figma.ui.postMessage({ type: 'spacing-data', data: analysis });
    }
  }
}

async function renameNode(nodeId: string, newName: string) {
  console.log('renameNode called with:', nodeId, newName);
  
  try {
    const node = await figma.getNodeByIdAsync(nodeId);
    console.log('Found node:', node ? node.name : 'null');
    
    if (node) {
      const oldName = node.name;
      console.log('Attempting to rename from', oldName, 'to', newName);
      
      node.name = newName;
      console.log('Rename successful');
      
      figma.ui.postMessage({ 
        type: 'node-renamed', 
        message: `Renamed "${oldName}" to "${newName}"` 
      });

      // Re-analyze to update the UI with new names
      if (figma.currentPage.selection.length > 0) {
        const targetNode = figma.currentPage.selection[0];
        if (targetNode.type === 'FRAME' || targetNode.type === 'COMPONENT' || targetNode.type === 'INSTANCE') {
          const analysis = analyzeSpacing(targetNode as FrameNode);
          currentSpacingData = analysis;
          figma.ui.postMessage({ type: 'spacing-data', data: analysis });
        }
      }
    } else {
      console.log('Node not found for ID:', nodeId);
      figma.ui.postMessage({ 
        type: 'error', 
        message: `Node not found for renaming` 
      });
    }
  } catch (error) {
    console.error('Error in renameNode:', error);
    figma.ui.postMessage({ 
      type: 'error', 
      message: `Failed to rename: ${error}` 
    });
  }
}

function highlightByName(nodeName: string) {
  // Search for nodes with the given name on the current page
  const matchingNodes: SceneNode[] = [];
  
  function searchNode(node: SceneNode) {
    if (node.name === nodeName) {
      matchingNodes.push(node);
    }
    
    if ('children' in node) {
      node.children.forEach(child => {
        if ('name' in child) {
          searchNode(child as SceneNode);
        }
      });
    }
  }

  // Search through all nodes on the current page
  figma.currentPage.children.forEach(child => {
    if ('name' in child) {
      searchNode(child as SceneNode);
    }
  });

  if (matchingNodes.length > 0) {
    figma.currentPage.selection = matchingNodes;
    figma.viewport.scrollAndZoomIntoView(matchingNodes);
    
    figma.ui.postMessage({ 
      type: 'highlighted', 
      message: `Selected ${matchingNodes.length} node${matchingNodes.length > 1 ? 's' : ''} named "${nodeName}"` 
    });
  } else {
    figma.ui.postMessage({ 
      type: 'highlighted', 
      message: `No nodes found with name "${nodeName}"` 
    });
  }
}
