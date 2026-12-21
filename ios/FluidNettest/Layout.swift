import SwiftUI

/// The adaptive layout on iOS and iPadOS: the app picks its layout from the window's own size
/// (width and height), never from the device type, so an iPad in Slide Over or a narrow Stage
/// Manager window gets the phone layout and an iPhone in landscape gets the short one.
///
/// A copy of src/ui/breakpoints.json, in points. tests/layout.test.ts checks the two match.
/// The rules are in docs/adaptive-layout.md.
enum Breakpoints {
    static let medium: CGFloat = 600
    static let expanded: CGFloat = 840
    static let large: CGFloat = 1600
    static let short: CGFloat = 560
    static let veryShort: CGFloat = 380
    static let phoneAspect: CGFloat = 0.6
    static let sidebar: CGFloat = 1000
    static let sidebarWhenShort: CGFloat = 1200
    static let paneMin: CGFloat = 680
    static let threePaneMin: CGFloat = 1360
    static let railWidth: CGFloat = 76
    static let sidebarWidth: CGFloat = 236
}

struct AdaptiveLayout: Equatable {
    enum Width { case compact, medium, expanded, large }
    enum Height { case regular, short, veryShort }
    enum Nav { case bottom, rail, sidebar }

    var width: Width
    var height: Height
    var nav: Nav
    var panes: Int

    /// The phone layout: bottom navigation, one pane, bottom sheets, larger touch targets.
    var isPhone: Bool { width == .compact }

    /// The same rules as classify() in src/ui/layout.svelte.ts.
    init(size: CGSize) {
        let w = size.width
        let h = size.height
        let tall = h > 0 && w / h <= Breakpoints.phoneAspect
        if w < Breakpoints.medium || (tall && w < Breakpoints.expanded) {
            width = .compact
        } else if w < Breakpoints.expanded {
            width = .medium
        } else if w < Breakpoints.large {
            width = .expanded
        } else {
            width = .large
        }
        if h < Breakpoints.veryShort {
            height = .veryShort
        } else if h < Breakpoints.short {
            height = .short
        } else {
            height = .regular
        }
        if width == .compact {
            nav = .bottom
        } else if w < Breakpoints.sidebar || (height != .regular && w < Breakpoints.sidebarWhenShort) {
            nav = .rail
        } else {
            nav = .sidebar
        }
        let content = w - (nav == .bottom ? 0 : nav == .rail ? Breakpoints.railWidth : Breakpoints.sidebarWidth)
        panes = content >= Breakpoints.threePaneMin ? 3 : content >= Breakpoints.paneMin ? 2 : 1
    }
}

private struct AdaptiveLayoutKey: EnvironmentKey {
    static let defaultValue = AdaptiveLayout(size: CGSize(width: 390, height: 844))
}

extension EnvironmentValues {
    /// The current window's layout. Screens read it to choose one or more panes.
    var adaptiveLayout: AdaptiveLayout {
        get { self[AdaptiveLayoutKey.self] }
        set { self[AdaptiveLayoutKey.self] = newValue }
    }
}

/// Measures the window and puts its layout in the environment. Changes animate gently, or
/// instantly with Reduce Motion. The keyboard doesn't count as lost height, so the layout
/// doesn't jump while typing.
struct AdaptiveRoot<Content: View>: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    private let content: (AdaptiveLayout) -> Content

    init(@ViewBuilder content: @escaping (AdaptiveLayout) -> Content) {
        self.content = content
    }

    var body: some View {
        GeometryReader { geo in
            let layout = AdaptiveLayout(size: geo.size)
            content(layout)
                .environment(\.adaptiveLayout, layout)
                .animation(reduceMotion ? nil : .easeInOut(duration: 0.24), value: layout)
        }
        .ignoresSafeArea(.keyboard)
    }
}

extension View {
    /// Bottom tabs in the phone layout; a sidebar the person can show when there's room. On
    /// iOS 18 and later the system switches between them as the window changes, keeping the
    /// selected tab and each tab's navigation.
    @ViewBuilder
    func adaptiveTabs() -> some View {
        if #available(iOS 18.0, *) {
            tabViewStyle(.sidebarAdaptable)
        } else {
            self
        }
    }
}
