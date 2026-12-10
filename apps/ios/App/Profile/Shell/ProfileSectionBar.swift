import Core
import SwiftUI

/// Web `TabsFrame` + `TabLinks` (`bg-black/22`, gliding `white/15` fill):
/// - `< md` (`Closed` & `Held Tall`): `h: 58 rounded-14 p: 4`, only the open tab
///   expands with its `18 pt` icon + `13 pt` semibold label while the 5 shut tabs
///   collapse to `20 pt` icons.
/// - `>= md` (`Open Wide`): `h: 56 rounded-18 p: 10 gap: 4`, all 6 tabs show
///   `16 pt` icon + `14 pt` medium label inside `h: 36 rounded-8` pills.
struct ProfileSectionBar: View {
    @Binding var selection: YouSection

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var glideAnimation: Animation? {
        reduceMotion ? nil : .spring(duration: 0.28, bounce: 0)
    }

    var body: some View {
        if pose == .wide {
            wideBar
                .sensoryFeedback(.selection, trigger: selection)
        } else {
            compactBar
                .sensoryFeedback(.selection, trigger: selection)
        }
    }

    private var compactBar: some View {
        HStack(spacing: 0) {
            ForEach(YouSection.allCases) { item in
                let active = item == selection
                Button {
                    select(item)
                } label: {
                    HStack(spacing: active ? 7 : 0) {
                        GlyphIcon(glyph: item.profileGlyph(expanded: false), size: 20)
                            .scaleEffect(active ? 18.0 / 20.0 : 1.0)
                            .frame(width: active ? 18 : 20, height: 20)

                        if active {
                            Text(item.title)
                                .font(Font.custom(KitFont.Face.inter.name, size: 13).weight(.semibold))
                                .lineLimit(1)
                                .fixedSize(horizontal: true, vertical: false)
                                .transition(
                                    .asymmetric(
                                        insertion: .opacity.animation(
                                            reduceMotion ? nil : .easeOut(duration: 0.16).delay(0.05)
                                        ),
                                        removal: .opacity.animation(
                                            reduceMotion ? nil : .easeOut(duration: 0.05)
                                        )
                                    )
                                )
                        }
                    }
                    .foregroundStyle(active ? .white : .white.opacity(0.6))
                    .padding(.horizontal, active ? Spacing.s12 : 0)
                    .frame(
                        minWidth: active ? 0 : 40,
                        idealWidth: active ? nil : 46,
                        maxWidth: active ? .infinity : 46,
                        minHeight: 50,
                        maxHeight: 50
                    )
                    .clipped()
                    .glidingPillTarget(id: item)
                    .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .layoutPriority(active ? 1 : 0)
                .accessibilityLabel(item.title)
                .accessibilityAddTraits(active ? .isSelected : [])
                .accessibilityIdentifier("profile-section-\(item.title)")
            }
        }
        .glidingPillFill(
            selection: selection,
            shape: RoundedRectangle(cornerRadius: 10),
            fill: .white.opacity(0.15),
            animation: glideAnimation
        )
        .animation(glideAnimation, value: selection)
        .padding(Spacing.s4)
        .frame(maxWidth: .infinity)
        .frame(height: 58)
        .background(Color.black.opacity(0.22), in: .rect(cornerRadius: 14))
    }

    private var wideBar: some View {
        HStack(spacing: Spacing.s4) {
            ForEach(YouSection.allCases) { item in
                let active = item == selection
                Button {
                    select(item)
                } label: {
                    HStack(spacing: Spacing.s8) {
                        GlyphIcon(glyph: item.profileGlyph(expanded: true), size: 16, textStyle: .subheadline)
                        Text(item.title)
                            .kitFont(.bodySm, weight: .medium)
                            .lineLimit(1)
                    }
                    .foregroundStyle(active ? .white : .white.opacity(0.6))
                    .padding(.leading, 14)
                    .padding(.trailing, Spacing.s16)
                    .frame(height: 36)
                    .glidingPillTarget(id: item)
                    .padding(.vertical, 4)
                    .contentShape(.rect)
                    .padding(.vertical, -4)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(active ? .isSelected : [])
                .accessibilityIdentifier("profile-section-\(item.title)")
            }
            Spacer(minLength: 0)
        }
        .glidingPillFill(
            selection: selection,
            shape: RoundedRectangle(cornerRadius: 8),
            fill: .white.opacity(0.15),
            animation: glideAnimation
        )
        .animation(glideAnimation, value: selection)
        .padding(10)
        .frame(maxWidth: .infinity, alignment: .leading)
        .frame(height: 56)
        .background(Color.black.opacity(0.22), in: .rect(cornerRadius: 18))
    }

    private func select(_ item: YouSection) {
        guard item != selection else { return }
        selection = item
    }
}
