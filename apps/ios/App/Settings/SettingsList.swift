import Core
import SwiftUI

/// Settings' list: the sections (Profile first, as the account row: no
/// identity header above it; owner, 11 Dec), On tvseri.es, About and
/// Sign out, then the version. Stacked (closed, held tall) each row is a
/// card, as on the web's phone page (owner, 19 Dec), and a section's pushes
/// and carries a chevron; open wide it is a sidebar whose picked row is
/// marked.
///
/// Equal while its rows, form, mark and data are, as `SettingsPageView`:
/// putting the sidebar away runs Settings' body again, which re-evaluated
/// every row in the column's first frame. Its actions write the shell's
/// navigation or ask for sign-in, and the motion is read here when they run.
struct SettingsList: View, Equatable {
    let rows: SettingsRows
    let split: Bool
    /// Open wide, the section shown beside the list.
    let shown: SettingsSection?
    let data: SettingsData
    let onOpen: (SettingsSection) -> Void
    let onSignIn: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var askingSignOut = false

    nonisolated static func == (lhs: Self, rhs: Self) -> Bool {
        lhs.rows == rhs.rows && lhs.split == rhs.split && lhs.shown == rhs.shown && lhs.data === rhs.data
    }

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.settingsListBody)
        #endif
        VStack(alignment: .leading, spacing: split ? 14 : Spacing.s24) {
            VStack(alignment: .leading, spacing: 0) {
                group {
                    if rows.showsSignIn {
                        Button(action: onSignIn) {
                            MenuRowLabel(glyph: .userRound18, title: String(localized: .signIn), accessory: split ? .none : .chevron, isCard: !split)
                        }
                        .buttonStyle(.menuRow)
                    }
                    ForEach(rows.sections.filter { $0 != .acknowledgements }, id: \.self, content: sectionRow)
                }

                if !rows.webLinks.isEmpty {
                    groupGap
                    groupTitle(String(localized: .onTvseries))
                    group {
                        ForEach(rows.webLinks, content: webRow)
                    }
                }

                groupGap
                groupTitle(String(localized: .about))
                group {
                    if let privacy = model.webURL("/privacy") {
                        Link(destination: privacy) {
                            MenuRowLabel(glyph: .shield18, title: String(localized: .privacy), accessory: .external, isCard: !split)
                        }
                        .buttonStyle(.menuRow)
                    }
                    if rows.sections.contains(.acknowledgements) {
                        sectionRow(.acknowledgements)
                    }
                }

                if rows.showsSignOut {
                    divider
                    signOutRow
                }
            }
            .recordsSnapshotFrame("settings-rows")

            Text(.version(AppVersion.marketing, AppVersion.build))
                .kitFont(.caption)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.6))
                .padding(.horizontal, split ? Spacing.s12 : 0)
                .padding(.top, split ? Spacing.s8 : 0)
        }
    }

    private func group(@ViewBuilder _ rows: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: split ? MenuRow.spacing : MenuRow.cardSpacing, content: rows)
    }

    @ViewBuilder
    private func webRow(_ link: SettingsWebLink) -> some View {
        if let url = link.url(host: model.callbackHost) {
            Link(destination: url) {
                MenuRowLabel(
                    glyph: link.kind.glyph,
                    title: link.title,
                    subtitle: link.subtitle,
                    subtitleLineLimit: nil,
                    accessory: .external,
                    isCard: !split
                )
            }
            .buttonStyle(.menuRow)
        }
    }

    private var signOutRow: some View {
        Button { askingSignOut = true } label: {
            MenuRowLabel(
                glyph: .logOut16,
                title: String(localized: .signOut),
                subtitle: model.me?.email,
                subtitlePending: model.me == nil,
                tone: .quiet,
                isCard: !split
            )
        }
        .buttonStyle(.menuRow)
        .confirmationDialog(Text(.signOutConfirm), isPresented: $askingSignOut, titleVisibility: .visible) {
            Button(role: .destructive) {
                Task { await model.signOut() }
            } label: {
                Text(.signOut)
            }
        }
    }

    private func sectionRow(_ section: SettingsSection) -> some View {
        let subtitle = subtitle(section)
        return Button { SettingsMotion.move(reduceMotion: reduceMotion) { onOpen(section) } } label: {
            MenuRowLabel(
                glyph: section.glyph,
                title: section.title,
                subtitle: subtitle.text,
                subtitlePending: subtitle.pending,
                accessory: split ? .none : .chevron,
                selected: split && shown == section,
                isCard: !split
            )
        }
        .buttonStyle(.menuRow)
    }

    /// A section row's line: what it holds now, a ghost until that's known.
    private func subtitle(_ section: SettingsSection) -> (text: String?, pending: Bool) {
        switch section {
        case .profile:
            guard let me = model.me else { return (nil, true) }
            let name = me.name.flatMap { $0.isEmpty ? nil : $0 }
            return (name.map { String(localized: .profileLineNamed(me.username, $0)) } ?? String(localized: .profileLine(me.username)), false)
        case .passkeys:
            return (String(localized: .passkeysLine), false)
        case .services:
            guard let page = data.services else { return (nil, !data.servicesFailed) }
            return (ServicesShelf.line(region: page.region.name, services: page.selected), false)
        case .connectedApps:
            guard let page = data.connectedApps else { return (nil, !data.connectedAppsFailed) }
            // Plex's moment carries the summary in its prefix
            return (page.summaryAt?.line(now: .now) ?? page.summary, false)
        case .notifications:
            return notificationsLine
        case .yourData:
            return model.me == nil ? (nil, true) : (String(localized: .yourDataLine), false)
        case .acknowledgements:
            return (nil, false)
        }
    }

    /// Whether messages can come, then how many kinds of them do
    private var notificationsLine: (text: String?, pending: Bool) {
        switch model.pushPermission {
        case nil: return (nil, true)
        case .unasked: return (String(localized: .notificationsUnasked), false)
        case .denied: return (String(localized: .notificationsDenied), false)
        case .on:
            guard let page = data.notifications else { return (nil, data.notificationsFailure == nil) }
            let on = page.rows.count { data.hears($0) }
            return switch on {
            case page.rows.count: (String(localized: .notificationsOn), false)
            case 0: (String(localized: .notificationsOff), false)
            default: (String(localized: .notificationsSome(on, page.rows.count)), false)
            }
        }
    }

    /// Between two groups: a line in the sidebar, room between the cards
    @ViewBuilder
    private var groupGap: some View {
        if split { divider } else { Color.clear.frame(height: Spacing.s24) }
    }

    private var divider: some View {
        Rectangle()
            .fill(.white.opacity(0.07))
            .frame(height: 1)
            .padding(.vertical, split ? 10 : Spacing.s16)
            .padding(.horizontal, split ? Spacing.s12 : 0)
            .accessibilityHidden(true)
    }

    private func groupTitle(_ title: String) -> some View {
        Text(title)
            .kitFont(.overline)
            .foregroundStyle(.white.opacity(0.6))
            .padding(.horizontal, split ? Spacing.s12 : 0)
            .padding(.top, Spacing.s4)
            .padding(.bottom, split ? Spacing.s4 : Spacing.s12)
            .accessibilityAddTraits(.isHeader)
    }
}

extension SettingsSection {
    var title: String {
        switch self {
        case .profile: String(localized: .profile)
        case .passkeys: String(localized: .passkeys)
        case .services: String(localized: .streamingServices)
        case .connectedApps: String(localized: .connectedApps)
        case .notifications: String(localized: .notifications)
        case .yourData: String(localized: .yourData)
        case .acknowledgements: String(localized: .acknowledgements)
        }
    }

    var glyph: Glyph {
        switch self {
        case .profile: .userRound18
        // The lock, as the web's Passkeys section.
        case .passkeys: .lock16
        case .services: .tv18
        case .connectedApps: .plug18
        case .notifications: .bell18
        case .yourData: .database18
        case .acknowledgements: .info18
        }
    }
}

extension SettingsWebLink.Kind {
    var glyph: Glyph {
        switch self {
        case .importHistory: .downloadLine18
        case .exportHistory, .unknown: .share18
        }
    }
}
