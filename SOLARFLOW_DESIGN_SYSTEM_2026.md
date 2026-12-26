# SolarFlow Design System 2026
## Modern Premium SaaS Frontend Redesign

### Design Philosophy
SolarFlow is redesigned as a premium, modern B2B SaaS product for the solar energy industry. The design feels premium, professional, trustworthy, and forward-thinking — suitable for serious solar engineers and business leaders making critical decisions about renewable energy systems.

### Color Palette

#### Primary: Solar Green
- **Deep Green (#176B4D)**: Primary action buttons, active navigation, key highlights
- **Vibrant Energy Green (#22A06B)**: Secondary actions, success states, positive indicators
- **Soft Mint (#E8F5EB)**: Light backgrounds, hover states, disabled backgrounds

#### Accent: Solar Amber
- **Warm Amber (#F5B942)**: Notifications, warnings, pending states, energy indicators
- **Amber Light (#FBF4E5)**: Light background for amber states

#### Neutrals
- **Deep Charcoal (#1A1F1E)**: Primary text
- **Slate Gray (#475569)**: Secondary text
- **Cool Gray (#94A3B8)**: Tertiary text, borders
- **Warm White (#F9FAFB)**: Page background, surfaces
- **Pure White (#FFFFFF)**: Card surfaces, elevated elements

### Typography

#### Font Family: Inter (or Manrope alternative)
- **Display**: 28-32px, weight 700, letter-spacing -1px for page titles
- **Heading**: 16-18px, weight 600, letter-spacing -0.5px for section heads
- **Subheading**: 14px, weight 600, color: slate gray for descriptions
- **Body**: 14px, weight 400, line-height 1.5 for readable text
- **Caption**: 12px, weight 500, color: cool gray for labels
- **Mono**: 13px, weight 400 for data/codes

### Spacing System
- **XS**: 4px
- **SM**: 8px
- **MD**: 12px
- **LG**: 16px
- **XL**: 24px
- **2XL**: 32px
- **3XL**: 48px

### Component Updates

#### Buttons
- **Primary CTA**: Deep green (#176B4D), white text, 40px height, rounded 8px
- **Secondary**: White background, deep green border, deep green text
- **Tertiary**: Transparent, deep green text, hover: light mint background
- **All buttons**: Smooth 150ms transitions, subtle elevation on hover (2px shadow), active state: translateY(1px)

#### Cards
- **Elevation**: Clean white, 14-20px border-radius (consistent per use)
- **Border**: 1px solid #E2E8F0 (cool gray at 10%)
- **Shadow**: `0 1px 3px rgba(0,0,0,0.08)` for subtle depth
- **Hover**: Elevation increases to `0 4px 12px rgba(0,0,0,0.12)` with smooth transition
- **Padding**: 20px for content cards, 16px for compact cards

#### Sidebar Navigation
- **Width**: 260px, collapsible to icons at 200px (responsive)
- **Background**: Pure white with subtle bottom border
- **Logo**: Compact, mark + wordmark in deep green
- **Nav Items**: 36px height, 12px font, weight 500, letter-spacing 0.5px
- **Active Item**: Light mint background, deep green text, left border accent (3px)
- **Hover**: Light mint background, smooth 150ms transition

#### Forms & Inputs
- **Input Height**: 40px for primary, 36px for compact
- **Border**: 1px solid cool gray (#E2E8F0)
- **Focus**: Deep green border, 3px outline in light mint
- **Floating Labels**: Yes, on focus/fill
- **Placeholder**: Cool gray text
- **Help Text**: 12px, cool gray, below input

#### Tables & Lists
- **Header Background**: Warm white (#F9FAFB)
- **Header Text**: 12px, weight 600, cool gray, uppercase letter-spacing 0.7px
- **Rows**: 48px minimum height, alternating subtle hover
- **Borders**: 1px solid #E2E8F0 between rows
- **Status Badges**: Rounded 4px, 12px padding, no bright colors

#### Status Badges (Semantic Colors)
- **Success/Active**: Light mint background (#E8F5EB), vibrant green text (#22A06B)
- **Pending/Warning**: Amber light background (#FBF4E5), warm amber text (#F5B942)
- **Inactive/Draft**: Neutral background (#F3F4F6), slate gray text (#475569)
- **Error/Destructive**: Red only when truly destructive; light red background, red text

#### Modals & Drawers
- **Backdrop**: Semi-transparent dark with backdrop blur (8px)
- **Modal**: 450px wide (600px for large), white background, 16px border-radius
- **Shadow**: `0 20px 60px rgba(0,0,0,0.15)`
- **Animations**: Smooth fade-in + subtle scale-up (150ms)

#### Animations & Transitions
- **Subtle Motion**: All transitions 150-200ms ease-out
- **Page Transitions**: Fade + 4px slide-up for content
- **Button Hover**: 2px elevation shift with shadow transition
- **Dropdown Open**: Smooth 120ms fade + slide-down from 12px
- **Skeleton Loading**: Pulse animation on background color
- **Respect prefers-reduced-motion**: All animations disabled when set

### Layout Patterns

#### Dashboard Grid
- **KPI Cards**: 4-column grid on 1600px+, 2-column below 1200px, responsive 1-column on mobile
- **Spacing**: 16px gap between cards
- **Card Height**: Auto-sized by content, minimum 100px

#### Page Sections
- **Max Width**: 1400px centered
- **Side Padding**: 24px on desktop, 16px on tablet, 12px on mobile
- **Section Spacing**: 32px vertical spacing between sections

#### Responsive Breakpoints
- **Desktop**: 1400px+
- **Laptop**: 1024px - 1400px
- **Tablet**: 768px - 1024px
- **Mobile**: below 768px

### Dark Mode
- **Background**: #0F1117
- **Surface**: #161B22
- **Border**: #30363D
- **Text Primary**: #C9D1D9
- **Text Secondary**: #8B949E
- **Accent**: Slightly brighten greens (#2EA043)
- All shadows increase slightly for depth on dark background

### Micro-interactions

1. **Button Press**: Haptic-like subtle scale down (0.98x) for 100ms
2. **Hover Elevation**: Cards and buttons rise 2px with shadow expansion
3. **Loading States**: Gentle pulse animation (2s) on disabled state
4. **Dropdown Open**: 120ms stagger on menu items
5. **Success Confirmation**: Green checkmark with brief pulse
6. **Error Alert**: Shake animation (200ms) with red pulse

### Implementation Priorities

**Phase 1 (Core UI)**
- Update color tokens and CSS variables
- Modernize typography system
- Update buttons and form inputs
- Modernize sidebar navigation

**Phase 2 (Components)**
- Refresh cards and panels
- Update tables and lists
- Modernize modals and drawers
- Add smooth transitions

**Phase 3 (Pages)**
- Dashboard redesign
- Customer list modernization
- Quotation builder UI upgrade
- Settings page polish

**Phase 4 (Polish)**
- Dark mode implementation
- Animation refinement
- Accessibility audit
- Mobile responsiveness optimization

---

This design system ensures SolarFlow feels like a premium, modern 2026 SaaS product while maintaining all existing functionality and backend logic.