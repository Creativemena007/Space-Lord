# Space Lord - Spacing Inspector

A comprehensive Figma plugin for analyzing, managing, and standardizing spacing in your designs.

## ✨ Key Features

### **Component-Centric Analysis**
- **Grouped View**: See which components use each spacing value
- **Usage Count**: Understand spacing frequency and patterns
- **Smart Organization**: Group by spacing value with expandable details
- **Nested Analysis**: Recursively analyze all nested components and instances
- **Hierarchy Visualization**: See component depth and parent-child relationships

### **Direct Editing & Management**
- **Bulk Spacing Updates**: Modify spacing for multiple components simultaneously
- **Component Renaming**: Rename frames and components directly in the plugin
- **Real-time Preview**: See changes instantly on canvas

### **Advanced Workflow**
- **Pattern Recognition**: Identify common spacing values and outliers  
- **Interactive Navigation**: Click to select and highlight components
- **Batch Operations**: Select all components using specific spacing values
- **Export Options**: Download analysis as JSON or CSV

## 🚀 Usage

1. **Select** a frame, component, or instance in Figma
2. **Analyze** - Click "Analyze" to inspect spacing patterns
3. **View** - Toggle between grouped view and individual list
4. **Manage** - Use "Select All", "Edit", and "Rename" for bulk operations
5. **Export** - Download data for documentation or further analysis

## 📊 Analysis Summary

The plugin provides:
- **Total spacing count** and component count
- **Most frequently used** spacing values with usage frequency
- **Outlier detection** for inconsistent spacing patterns
- **Color-coded spacing types** for easy visual identification

## 🎯 New Capabilities

### **Component Groups View**
- Group components by spacing value (e.g., "24px spacing (8 components)")
- Expandable details showing which specific components use each spacing
- Bulk operations on entire spacing groups
- **Nested Component Discovery**: Find spacing in deeply nested component instances
- **Depth Filtering**: View specific nesting levels (Root only, Level 1, Level 2, etc.)
- **Visual Hierarchy**: Color-coded depth indicators and indented layout

### **Direct Actions**
- **Select All**: Highlight all components using a specific spacing value
- **Edit**: Change spacing for entire groups at once
- **Rename**: Update component names directly in the plugin
- **Real-time Updates**: See changes immediately reflected in analysis

## 💻 Development

```bash
npm install
npm run build
```

Import the plugin in Figma via Plugins > Development > Import plugin from manifest...

## 🎨 Spacing Types

- **Auto-layout** (blue): Spacing from `itemSpacing` property - **Editable**
- **Manual** (orange): Calculated distances between component boundaries - **View Only**
- **Padding** (green): Distance from container edges to child components - **Editable**
