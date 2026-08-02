# Global Friends - Design System Specifications

## Overview
This document defines the design system standards for the Global Friends Traveler Network platform. All components should adhere to these specifications to ensure consistency across the application.

---

## 1. Typography Hierarchy

### Display Headings
**Purpose:** Large, bold typography for main page headers and hero sections

| Usage | Font Size | Font Weight | Line Height | Letter Spacing |
|-------|-----------|--------------|-------------|----------------|
| H1 - Page Title | 32px - 48px | 900 (Black) | 1.15 - 1.2 | -0.02em |
| H2 - Section Header | 24px - 32px | 800 (Extra Bold) | 1.2 - 1.3 | -0.01em |
| H3 - Card Title | 18px - 20px | 700 (Bold) | 1.3 - 1.4 | normal |

**Examples:**
- "Tour Guide Dashboard" (H1)
- "Availability Calendar" (H2)
- "Personal Information" (H3)

---

### Section Titles
**Purpose:** Medium, semi-bold typography for card headers, subsections, and navigation labels

| Usage | Font Size | Font Weight | Line Height | Letter Spacing |
|-------|-----------|--------------|-------------|----------------|
| Section Header | 16px - 18px | 600 (Semi-Bold) | 1.4 - 1.5 | normal |
| Card Subtitle | 14px - 16px | 600 (Semi-Bold) | 1.4 - 1.5 | normal |
| Navigation Label | 13px - 14px | 500 (Medium) | 1.4 - 1.5 | 0.02em (uppercase) |

**Examples:**
- "About Me" section header
- "Languages" card subtitle
- "OVERVIEW" navigation label

---

### Body Text
**Purpose:** Regular weight typography for descriptions, comments, and primary content

| Usage | Font Size | Font Weight | Line Height | Letter Spacing |
|-------|-----------|--------------|-------------|----------------|
| Primary Body | 14px - 16px | 400 (Regular) | 1.5 - 1.6 | normal |
| Secondary Body | 13px - 14px | 400 (Regular) | 1.5 - 1.6 | normal |
| Review Comment | 14px - 15px | 400 (Regular) | 1.6 - 1.7 | normal |

**Examples:**
- Tour guide bio description
- Review comments
- Package descriptions

---

### Helper/Caption Text
**Purpose:** Small, muted typography for input labels, metadata, timestamps, and helper notes

| Usage | Font Size | Font Weight | Line Height | Letter Spacing |
|-------|-----------|--------------|-------------|----------------|
| Input Label | 12px - 13px | 600 (Semi-Bold) | 1.4 - 1.5 | 0.22em (uppercase) |
| Metadata | 11px - 12px | 500 (Medium) | 1.4 - 1.5 | normal |
| Helper Note | 11px - 12px | 400 (Regular) | 1.4 - 1.5 | normal |
| Timestamp | 10px - 11px | 400 (Regular) | 1.4 - 1.5 | normal |

**Examples:**
- "Legal Full Name" input label
- "2 weeks ago" timestamp
- "Account holder name must match..." helper note

---

## 2. Iconography Standards

### Layout/System Icons (24px Grid)
**Purpose:** Navigation, primary actions, and structural elements

| Context | Icon Size | Stroke Width | Usage |
|---------|-----------|--------------|-------|
| Navigation Sidebar | 20px - 24px | 2px | Menu items, sidebar icons |
| Header Actions | 20px - 24px | 2px | Notification bell, user profile |
| Card Icons | 20px - 24px | 2px | Metric icons, section headers |
| Form Input Prefix | 18px - 20px | 2px | Phone, email, map pin icons |
| Primary Buttons | 18px - 20px | 2px | Button embedded icons |

**Examples:**
- `LayoutDashboard`, `Calendar`, `Wallet` in sidebar
- `Bell`, `User` in header
- `Star`, `MapPin`, `Languages` in cards

---

### Inline Badge/Status Indicators (16px Grid)
**Purpose:** Status badges, micro-interactions, and compact UI elements

| Context | Icon Size | Stroke Width | Usage |
|---------|-----------|--------------|-------|
| Status Badges | 14px - 16px | 2px | Verified badges, status indicators |
| Table Actions | 14px - 16px | 2px | Accept, decline, message buttons |
| Tag Chips | 12px - 14px | 2px | Specialty tag icons (if used) |
| Alert/Info | 14px - 16px | 2px | Helper note icons, alerts |

**Examples:**
- `CheckCircle2` for verified status
- `Reply` in review actions
- `AlertCircle` for helper notes

---

### Icon Style Guidelines
- **Stroke Style:** Unified line-art stroke style (Lucide React icons)
- **Stroke Width:** Consistent 2px stroke across all sizes
- **Corner Radius:** Rounded corners for friendly, approachable aesthetic
- **Fill Style:** Selective fill for active/verified states (e.g., filled star for ratings)

---

## 3. Component Micro-Interactions & States

### Buttons

#### Primary Button
| State | Elevation | Border | Scale | Transition |
|-------|----------|--------|-------|------------|
| Default | Shadow-lg | None | 1 | 200ms ease-out |
| Hover | Shadow-xl | None | 1.02 | 200ms ease-out |
| Active | Shadow-md | None | 0.98 | 150ms ease-in |
| Disabled | Shadow-sm | None | 1 | 200ms ease-out |

**Behavior:**
- Hover: Slight scale up (1.02) with increased shadow
- Active: Scale down (0.98) with reduced shadow
- Disabled: Reduced shadow, no scale transform

---

#### Secondary Button
| State | Elevation | Border | Scale | Transition |
|-------|----------|--------|-------|------------|
| Default | Shadow-sm | 1px solid | 1 | 200ms ease-out |
| Hover | Shadow-md | 1px solid | 1.02 | 200ms ease-out |
| Active | Shadow-none | 1px solid | 0.98 | 150ms ease-in |
| Disabled | Shadow-none | 1px solid | 1 | 200ms ease-out |

**Behavior:**
- Hover: Slight scale up (1.02) with increased shadow
- Active: Scale down (0.98) with shadow removal
- Disabled: No shadow, no scale transform

---

#### Ghost/Text Button
| State | Elevation | Border | Scale | Transition |
|-------|----------|--------|-------|------------|
| Default | None | None | 1 | 200ms ease-out |
| Hover | None | None | 1 | 200ms ease-out |
| Active | None | None | 0.98 | 150ms ease-in |
| Disabled | None | None | 1 | 200ms ease-out |

**Behavior:**
- Hover: Background color change (no scale)
- Active: Slight scale down (0.98)
- Disabled: Opacity reduction

---

### Form Inputs

#### Text Input / Select
| State | Border Width | Box Shadow | Transition |
|-------|--------------|------------|------------|
| Default | 1px | None | 200ms ease-out |
| Hover | 1px | None | 200ms ease-out |
| Focus | 2px | Ring 3px | 200ms ease-out |
| Disabled | 1px | None | 200ms ease-out |
| Error | 2px | Ring 3px | 200ms ease-out |

**Behavior:**
- Default: 1px border, no shadow
- Hover: Border color change, no shadow
- Focus: 2px border with 3px ring shadow
- Disabled: Reduced opacity, no interaction
- Error: 2px border with 3px ring shadow (error color)

---

#### Textarea
| State | Border Width | Box Shadow | Transition |
|-------|--------------|------------|------------|
| Default | 1px | None | 200ms ease-out |
| Hover | 1px | None | 200ms ease-out |
| Focus | 2px | Ring 3px | 200ms ease-out |
| Disabled | 1px | None | 200ms ease-out |

**Behavior:**
- Same as Text Input, with resizable handle

---

### Toggle Switches

#### Live Ready Toggle
| State | Scale | Transition | Visual Feedback |
|-------|-------|------------|-----------------|
| Default (Off) | 1 | 300ms ease-out | Gray color, no animation |
| Hover (Off) | 1.05 | 300ms ease-out | Slight scale up |
| Active (On) | 1 | 300ms ease-out | Brand color, pulse animation |
| Hover (On) | 1.05 | 300ms ease-out | Slight scale up |

**Behavior:**
- Off state: Gray color, static
- On state: Brand color with pulse animation on indicator
- Hover: Slight scale (1.05) for both states

---

### Cards

#### Profile Card / Dashboard Card
| State | Elevation | Border | Scale | Transition |
|-------|----------|--------|-------|------------|
| Default | Shadow-sm | 1px solid | 1 | 300ms ease-out |
| Hover | Shadow-xl | 1px solid | 1.005 | 300ms ease-out |
| Active | Shadow-md | 1px solid | 0.995 | 150ms ease-in |

**Behavior:**
- Default: Subtle shadow, 1px border
- Hover: Increased shadow, slight scale up (1.005)
- Active: Reduced shadow, slight scale down (0.995)

---

#### Tour Package Card
| State | Elevation | Border | Scale | Transition |
|-------|----------|--------|-------|------------|
| Default | Shadow-sm | 1px solid | 1 | 200ms ease-out |
| Hover | Shadow-md | 1px solid | 1 | 200ms ease-out |
| Active | Shadow-none | 1px solid | 0.98 | 150ms ease-in |

**Behavior:**
- Default: Subtle shadow, 1px border
- Hover: Increased shadow, no scale
- Active: Shadow removal, scale down (0.98)

---

### Navigation Items

#### Sidebar Navigation
| State | Background | Border | Transition |
|-------|------------|--------|------------|
| Default | Transparent | None | 200ms ease-out |
| Hover | Slate-50 | None | 200ms ease-out |
| Active | Slate-100 | None | 200ms ease-out |

**Behavior:**
- Default: Transparent background
- Hover: Light background (slate-50)
- Active: Slightly darker background (slate-100)

---

### Upload Zones

#### Drag-and-Drop Upload
| State | Border | Background | Transition |
|-------|--------|------------|------------|
| Default | 2px dashed | Transparent | 200ms ease-out |
| Hover | 2px dashed | Slate-50 | 200ms ease-out |
| Drag Over | 2px solid | Slate-100 | 200ms ease-out |
| Error | 2px solid | Transparent | 200ms ease-out |

**Behavior:**
- Default: 2px dashed border, transparent background
- Hover: Border color change, light background
- Drag Over: Solid border, darker background
- Error: Solid border (error color)

---

### Gallery Images

#### Photo Gallery Item
| State | Scale | Transition |
|-------|-------|------------|
| Default | 1 | 300ms ease-out |
| Hover | 1.05 | 300ms ease-out |

**Behavior:**
- Default: No scale
- Hover: Scale up (1.05) for visual feedback

---

### Table Rows

#### Booking Table Row
| State | Background | Border | Transition |
|-------|------------|--------|------------|
| Default | Transparent | Bottom border | 200ms ease-out |
| Hover | Slate-50 | Bottom border | 200ms ease-out |

**Behavior:**
- Default: Transparent background
- Hover: Light background (slate-50)

---

### Tags/Chips

#### Specialty Tag
| State | Background | Border | Transition |
|-------|------------|--------|------------|
| Default | Slate-100 | 1px solid | 200ms ease-out |
| Hover | Slate-200 | 1px solid | 200ms ease-out |
| Active | Slate-900 | None | 200ms ease-out |
| Disabled | Slate-50 | 1px solid | 200ms ease-out |

**Behavior:**
- Default: Light background, 1px border
- Hover: Slightly darker background
- Active: Dark background, no border, white text
- Disabled: Very light background

---

## 4. Transition Timing Standards

| Interaction Type | Duration | Easing |
|-----------------|----------|--------|
| Micro-interactions (buttons, inputs) | 150ms - 200ms | ease-in / ease-out |
| Card hover effects | 200ms - 300ms | ease-out |
| Page transitions | 300ms - 400ms | ease-in-out |
| Sidebar collapse | 300ms | ease-out |
| Modal/appearance | 180ms - 200ms | ease-out |

---

## 5. Spacing Scale

| Token | Value | Usage |
|-------|-------|-------|
| xs | 4px | Tight spacing between inline elements |
| sm | 8px | Small gaps between related items |
| md | 16px | Standard spacing between sections |
| lg | 24px | Large spacing between major sections |
| xl | 32px | Extra large spacing for page layout |
| 2xl | 48px | Hero section spacing |

---

## 6. Border Radius Scale

| Token | Value | Usage |
|-------|-------|-------|
| sm | 8px | Small badges, tags |
| md | 12px | Input fields, buttons |
| lg | 16px | Cards, modals |
| xl | 24px | Large cards, containers |
| 2xl | 32px | Hero containers, major sections |
| full | 9999px | Circular elements (avatars, badges) |

---

## 7. Elevation/Shadow Scale

| Token | Value | Usage |
|-------|-------|-------|
| sm | 0 1px 2px 0 rgba(0,0,0,0.05) | Subtle depth (disabled states) |
| md | 0 4px 6px -1px rgba(0,0,0,0.1) | Medium depth (active states) |
| lg | 0 10px 15px -3px rgba(0,0,0,0.1) | Strong depth (default cards) |
| xl | 0 20px 25px -5px rgba(0,0,0,0.1) | Heavy depth (hover states) |
| 2xl | 0 25px 50px -12px rgba(0,0,0,0.25) | Maximum depth (modals, popovers) |

---

## Implementation Notes

- All transitions should use GPU-accelerated properties (transform, opacity) for optimal performance
- Avoid animating layout properties (width, height, margin, padding) when possible
- Use `motion-safe:transform-gpu` class for motion-safe devices
- Ensure all interactive elements have focus states for accessibility
- Maintain consistent timing functions across similar interaction types
