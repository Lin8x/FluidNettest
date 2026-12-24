import SwiftUI
import UIKit

/// Tile colors, the same as design/icons/icons.json (see docs/icons.md).
enum TileColor {
    case blue, green, teal, indigo, purple, red, orange, gray

    var gradient: LinearGradient {
        let (top, bottom): (UInt32, UInt32) = switch self {
        case .blue: (0x4FB0FF, 0x0A6CF0)
        case .green: (0x5FDD7C, 0x149A43)
        case .teal: (0x4FD6D2, 0x0B8A98)
        case .indigo: (0x8A8BFF, 0x4340CC)
        case .purple: (0xCB82FF, 0x8A2FD6)
        case .red: (0xFF7A6E, 0xD92B2B)
        case .orange: (0xFFB04D, 0xE8650A)
        case .gray: (0xA3ABB8, 0x5C6575)
        }
        return LinearGradient(colors: [Color(hex: top), Color(hex: bottom)], startPoint: .top, endPoint: .bottom)
    }
}

private extension Color {
    init(hex: UInt32) {
        self.init(red: Double(hex >> 16 & 0xFF) / 255, green: Double(hex >> 8 & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
    }
}

/// A row with a white SF Symbol on a colored tile, like the system's Settings app.
struct TileLabel: View {
    let title: String
    let symbol: String
    let color: TileColor
    @ScaledMetric private var size: CGFloat = 30

    init(_ title: String, _ symbol: String, _ color: TileColor) {
        self.title = title
        self.symbol = symbol
        self.color = color
    }

    var body: some View {
        Label {
            Text(title)
        } icon: {
            let shape = RoundedRectangle(cornerRadius: size * 0.225, style: .continuous)
            Image(systemName: symbol)
                .font(.system(size: size * 0.5, weight: .semibold))
                .foregroundStyle(.white)
                .shadow(color: .black.opacity(0.2), radius: 0.5, y: 0.5)
                .frame(width: size, height: size)
                .background(color.gradient, in: shape)
                .overlay(shape.strokeBorder(LinearGradient(colors: [.white.opacity(0.5), .clear, .black.opacity(0.15)], startPoint: .top, endPoint: .bottom), lineWidth: 0.7))
        }
    }
}

/// Settings: picks one of the app's alternate icons.
struct AppIconSection: View {
    private static let icons = ["default", "dark", "light", "minimal", "ocean", "lagoon", "sunset", "violet"]
    @State private var current = Self.icons.first { "AppIcon-\($0.capitalized)" == UIApplication.shared.alternateIconName } ?? "default"
    @State private var error: String?

    var body: some View {
        if UIApplication.shared.supportsAlternateIcons {
            Section {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 72), spacing: 8)], spacing: 12) {
                    ForEach(Self.icons, id: \.self) { name in
                        Button { choose(name) } label: {
                            VStack(spacing: 4) {
                                Image("IconPreview-\(name)").resizable().scaledToFit().frame(maxWidth: 68)
                                    .overlay(alignment: .topTrailing) {
                                        if name == current {
                                            Image(systemName: "checkmark.circle.fill").symbolRenderingMode(.palette).foregroundStyle(.white, Color.accentColor)
                                        }
                                    }
                                Text(name == "lagoon" ? "Forest" : name.capitalized).font(.caption).fontWeight(name == current ? .semibold : .regular)
                            }
                        }
                        .buttonStyle(.plain)
                        .accessibilityAddTraits(name == current ? .isSelected : [])
                    }
                }
                .padding(.vertical, 6)
                if let error { Text(error).foregroundStyle(.red) }
            } header: {
                Text("App icon")
            } footer: {
                Text("iOS shows a short message when the icon changes. The default follows your Home Screen's dark and tinted settings; the others keep their own colors.")
            }
        }
    }

    private func choose(_ name: String) {
        guard name != current else { return }
        UIApplication.shared.setAlternateIconName(name == "default" ? nil : "AppIcon-\(name.capitalized)") { e in
            Task { @MainActor in
                if let e { error = e.localizedDescription } else { current = name; error = nil }
            }
        }
    }
}
