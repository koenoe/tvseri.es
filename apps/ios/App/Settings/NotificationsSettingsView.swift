import Artwork
import Core
import SwiftUI
import UIKit

/// Settings' Notifications: what the app may tell the member, a row each
/// with the next one they'd get, pressed to stop it. The choices are the
/// member's, on every phone; the card over them is this phone's: iOS hasn't
/// asked yet, or was told no.
struct NotificationsSettingsView: View {
    let data: SettingsData

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @Environment(\.openURL) private var openURL
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            SettingsPageHeader(title: String(localized: .notifications), lede: (data.notifications ?? .placeholder).lede)
            if let page = data.notifications {
                content(page)
            } else if data.notificationsFailure != nil {
                RetryLine(message: .notificationsUnavailable) {
                    await data.loadNotifications(model)
                }
            } else {
                content(.placeholder)
                    .placeholderState()
                    .allowsHitTesting(false)
            }
        }
        .task { await data.loadNotifications(model) }
    }

    private func content(_ page: NotificationsPage) -> some View {
        let denied = model.pushPermission == .denied
        return VStack(spacing: Spacing.s16) {
            if denied {
                card(page.words.denied) {
                    if let url = URL(string: UIApplication.openNotificationSettingsURLString) { openURL(url) }
                }
            } else if model.pushPermission == .unasked {
                card(page.words.unasked) { Task { await model.askForNotifications() } }
            }
            rows(page.rows)
                .disabled(denied)
                .opacity(denied ? 0.45 : 1)
        }
        .recordsSnapshotFrame("settings-notifications")
    }

    private func card(_ words: NotificationsPage.Card, action: @escaping () -> Void) -> some View {
        HStack(spacing: Spacing.s12) {
            VStack(alignment: .leading, spacing: Spacing.s2) {
                Text(verbatim: words.title)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                Text(verbatim: words.line)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .combine)
            Button(action: action) { Text(verbatim: words.action) }
                .buttonStyle(.borderedCapsule(.sm))
                .fixedSize()
        }
        .padding(Spacing.cardPad)
        .settingsCard()
    }

    private func rows(_ rows: [NotificationsPage.Row]) -> some View {
        let now = Date.now
        return VStack(alignment: .leading, spacing: 0) {
            ForEach(rows) { row in
                let on = data.hears(row)
                Button { toggle(row, on: !on) } label: {
                    NotificationRowLabel(row: row, on: on, now: now)
                }
                .buttonStyle(PassPress(scale: 0.98))
                .accessibilityAddTraits(.isToggle)
                .accessibilityValue(Text(on ? .notificationsOn : .notificationsOff))
                .overlay(alignment: .top) {
                    if row.id != rows.first?.id {
                        Color.white.opacity(0.08)
                            .frame(height: 1)
                            .padding(.leading, NotificationRowLabel.markWidth + Spacing.s12)
                    }
                }
            }
        }
        // A row brings its own room above and below
        .padding(.vertical, -Spacing.s12)
        .padding(Spacing.cardPad)
        .settingsCard()
    }

    private func toggle(_ row: NotificationsPage.Row, on: Bool) {
        withAnimation(reduceMotion ? nil : PassMotion.easeOut(0.16)) {
            data.setNotifications(row.id, on: on, model) { error in
                toast?.failed(error, String(localized: .saveFailed))
            }
        }
    }
}

/// A row: the picture of what its next message is about, its name and that
/// message, and a check while the member hears about it.
private struct NotificationRowLabel: View {
    let row: NotificationsPage.Row
    let on: Bool
    let now: Date

    static let markWidth: CGFloat = 36

    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        HStack(spacing: Spacing.s12) {
            mark
                .frame(width: Self.markWidth, height: 54)
                .opacity(on ? 1 : 0.4)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: Spacing.s2) {
                Text(verbatim: row.title)
                    .kitFont(.bodySm, weight: .medium, size: 15, lineHeight: 22)
                    .foregroundStyle(.white.opacity(on ? 1 : 0.6))
                    .lineLimit(typeSize.isAccessibilitySize ? nil : 1)
                // A long title takes a second line: the day comes last
                Text(verbatim: row.line(now: now))
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(on ? 0.8 : 0.45))
                    .lineLimit(typeSize.isAccessibilitySize ? nil : 2)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            GlyphIcon(glyph: .check16)
                .foregroundStyle(.white)
                .opacity(on ? 1 : 0)
                .accessibilityHidden(true)
        }
        .padding(.vertical, Spacing.s12)
        .contentShape(.rect)
    }

    @ViewBuilder
    private var mark: some View {
        switch row.mark {
        case let .poster(url):
            Picture(url, .poster, radius: 6, slot: .posterMark)
        case let .logo(image, name):
            ServiceLogo(logo: image, name: name, size: Self.markWidth, cornerRadius: 9)
        case let .level(level):
            tile { TasteLevelMeter(level: level, size: .row) }
        case nil:
            tile { GlyphIcon(glyph: row.id.glyph).foregroundStyle(.white) }
        }
    }

    private func tile(@ViewBuilder _ content: () -> some View) -> some View {
        content()
            .frame(width: Self.markWidth, height: Self.markWidth)
            .background(.white.opacity(0.08), in: .rect(cornerRadius: 9))
    }
}

private extension NotificationKind {
    /// Its own icon, with nothing ahead to picture
    var glyph: Glyph {
        switch self {
        case .syncs: .refresh18
        case .seasons: .calendarDays18
        case .episodes: .tv18
        case .finished: .complete16
        case .followers: .userRound18
        }
    }
}
