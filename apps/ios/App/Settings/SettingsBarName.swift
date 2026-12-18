import SwiftUI

/// The heading at the top of a Settings page (`SettingsPageHeader`), as
/// the bar over it needs it: which one has scrolled away
@MainActor @Observable
final class SettingsHeading {
    fileprivate(set) var gone: String?
}

/// The page's name in Settings' bar: only once the page's own heading has
/// scrolled away, so it never stands twice. A page without one (the list,
/// and open wide the window itself) has its name here all the time.
struct SettingsBarName: View {
    let name: String
    let isOnPage: Bool

    @Environment(\.settingsHeading) private var heading

    var body: some View {
        let shows = !isOnPage || heading?.gone == name
        ZStack {
            if shows {
                Text(name)
                    .kitFont(.body, weight: .semibold)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .accessibilityAddTraits(.isHeader)
                    .recordsSnapshotFrame("settings-bar-name")
                    .id(name)
                    .transition(.opacity)
            }
        }
        .animation(.easeOut(duration: 0.2), value: shows)
    }
}

/// On a page's heading: tells the bar when it has scrolled away
struct SettingsHeadingScrolls: ViewModifier {
    let name: String

    @Environment(\.settingsHeading) private var heading

    func body(content: Content) -> some View {
        content
            .onGeometryChange(for: Bool.self) { $0.frame(in: .scrollView(axis: .vertical)).maxY <= 0 } action: { gone in
                if gone { heading?.gone = name } else if heading?.gone == name { heading?.gone = nil }
            }
            .onDisappear { if heading?.gone == name { heading?.gone = nil } }
    }
}

extension EnvironmentValues {
    @Entry var settingsHeading: SettingsHeading?
}
