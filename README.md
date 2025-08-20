# Space Lord - Spacing Inspector

A Figma plugin that analyzes and reports on spacing patterns within your designs.

## Features

- **Auto-layout Analysis**: Detects `itemSpacing` values in auto-layout frames
- **Manual Spacing Detection**: Measures gaps between adjacent components
- **Padding Analysis**: Calculates distance from frame edges to child components
- **Pattern Recognition**: Identifies common spacing values and outliers
- **Interactive Navigation**: Click spacing values to highlight components on canvas
- **Export Options**: Download analysis as JSON or CSV

## Usage

1. Select a frame, component, or instance in Figma
2. Click "Analyze" in the plugin panel
3. Review spacing data organized by type (Auto-layout, Manual, Padding)
4. Click any spacing value to navigate to and select the related components
5. Export data for further analysis or documentation

## Analysis Summary

The plugin provides:
- Total spacing count
- Most frequently used spacing values
- Outlier detection for inconsistent spacing
- Color-coded spacing types for easy identification

## Development

```bash
npm install
npm run build
```

Import the plugin in Figma via Plugins > Development > Import plugin from manifest...

## Spacing Types

- **Auto-layout** (blue): Spacing from `itemSpacing` property
- **Manual** (orange): Calculated distances between component boundaries  
- **Padding** (green): Distance from container edges to child components
