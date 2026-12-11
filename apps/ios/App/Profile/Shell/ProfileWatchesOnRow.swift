import Artwork
import Core
import SwiftUI

/// Web `WatchesOn.tsx`: `Watches on` label on the left with up to 8 `22×22`
/// provider marks + `+N` count pill, owner `"Not set"` + dashed `+` trigger,
/// or visitor empty `22 pt` alignment spacer.
struct ProfileWatchesOnRow: View {
    let isOwner: Bool
    let watchesOn: [ProfileProviderIcon]
    let watchesOnExtra: Int
    /// The marks right after the label, not at the row's far end: open
    /// wide, under the identity lines, where the far end is half a display
    /// away (owner, 10 Dec: the label floated mid-page).
    var packed = false
    @Environment(\.openSettings) private var openSettings

    var body: some View {
        if !watchesOn.isEmpty {
            let cap = watchesOnExtra > 0 ? 7 : 8
            let extra = watchesOnExtra + max(0, watchesOn.count - cap)
            HStack(spacing: Spacing.s12) {
                Text("Watches on")
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)

                if !packed { Spacer(minLength: Spacing.s8) }

                HStack(spacing: Spacing.s4) {
                    ForEach(watchesOn.prefix(cap), id: \.name) { provider in
                        LogoMark(url: provider.logo, slot: .icon) {
                            RoundedRectangle(cornerRadius: 5).fill(.white.opacity(0.08))
                        }
                        .frame(width: 22, height: 22)
                        .clipShape(.rect(cornerRadius: 5))
                        .overlay {
                            RoundedRectangle(cornerRadius: 5)
                                .strokeBorder(.white.opacity(0.1), lineWidth: 1)
                        }
                        .accessibilityLabel(provider.name)
                    }
                    if extra > 0 {
                        BadgePill(text: "+\(extra)", variant: .count)
                    }
                }
            }
            .frame(minHeight: 22)
        } else if isOwner {
            HStack(spacing: Spacing.s12) {
                Text("Watches on")
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)

                if !packed { Spacer(minLength: Spacing.s8) }

                HStack(spacing: Spacing.s8) {
                    Text("Not set")
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))

                    Button { openSettings(.services) } label: {
                        GlyphIcon(glyph: .plus12, size: 12, textStyle: .caption)
                            .foregroundStyle(.white.opacity(0.6))
                            .frame(width: 22, height: 22)
                            .background(Color(.ground), in: .rect(cornerRadius: 5))
                            .overlay {
                                RoundedRectangle(cornerRadius: 5)
                                    .strokeBorder(.white.opacity(0.3), style: StrokeStyle(lineWidth: 1.5, dash: [3, 2.5]))
                            }
                    }
                    .buttonStyle(.plain)
                    .padding(11)
                    .contentShape(.rect)
                    .padding(-11)
                    .accessibilityLabel("Add services")
                }
            }
            .frame(minHeight: 22)
        } else {
            Color.clear.frame(height: 22)
        }
    }
}
