import Core
import SwiftUI

/// The Library's menu: open wide beside the page, held tall and closed
/// sliding over it, the same on every page (owner, 10 Dec: navigation only;
/// a page's options are a sheet from its toolbar). The compact identity
/// heads it and is the way to the landing, the profile's own page (the
/// web's `/u/{name}`), marked while it shows; then the pages in the web's
/// tab order, with glyphs and counts, the shown one marked. Your Settings
/// is the gear beside your identity (owner, 10 Dec: profile actions sit
/// with the identity, never on a page's bar; Edit profile is Settings'
/// first section, so it has no button of its own).
struct LibraryMenu: View {
    @Bindable var session: ProfileSession
    let facts: LibraryMenuFacts

    @Environment(LibraryNavigation.self) private var navigation
    @Environment(AppModel.self) private var model
    @Environment(\.libraryIsOwner) private var isOwner
    @Environment(\.openSettings) private var openSettings
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.menuBody)
        #endif
        let signedIn = model.phase == .signedIn
        VStack(alignment: .leading, spacing: Spacing.s12) {
            HStack(alignment: .center, spacing: Spacing.s4) {
                identity(signedIn: signedIn)
                if isOwner, signedIn {
                    Button { openSettings() } label: {
                        Label(.settings, glyph: .settings22, bold: legibility == .bold)
                            .labelStyle(.iconOnly)
                            .frame(width: 44, height: 44)
                            .contentShape(.rect)
                    }
                    .buttonStyle(.menuRow)
                    .foregroundStyle(.white.opacity(0.8))
                    .accessibilityIdentifier("library-settings")
                }
            }

            ScrollView {
                VStack(spacing: MenuRow.spacing) {
                    ForEach(LibraryDestination.menu(signedIn: signedIn, counts: facts.counts, shown: navigation.shown), id: \.self) { destination in
                        LibraryMenuRow(
                            destination: destination,
                            selected: navigation.shown == destination,
                            count: facts.counts[destination]
                        ) {
                            navigation.select(destination)
                        }
                    }
                }
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
        }
        .padding(EdgeInsets(top: Spacing.s24, leading: Spacing.s12, bottom: Spacing.s12, trailing: Spacing.s12))
    }

    /// Signed out a member's profile is their year alone (the web serves
    /// no landing to visitors): the identity names them and opens nothing.
    @ViewBuilder
    private func identity(signedIn: Bool) -> some View {
        if signedIn {
            let selected = navigation.shown == .overview
            Button {
                navigation.select(.overview)
            } label: {
                LibraryIdentity(session: session)
                    .menuRowFrame(selected: selected)
            }
            .buttonStyle(.plain)
            .accessibilityAddTraits(selected ? .isSelected : [])
            .accessibilityHint("Opens the profile")
            .accessibilityIdentifier("library-landing")
        } else {
            LibraryIdentity(session: session)
                .padding(.horizontal, Spacing.s12)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}
