import Core
import SwiftUI
import UIKit

/// Settings' Notifications: what the app may tell the member, a card each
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
        return VStack(spacing: Spacing.s8) {
            ForEach(rows) { row in
                let on = data.hears(row)
                Button { toggle(row, on: !on) } label: {
                    NotificationRow(row: row, on: on, now: now)
                }
                .buttonStyle(PassPress(scale: 0.98))
                .accessibilityAddTraits(.isToggle)
                .accessibilityValue(Text(on ? .notificationsOn : .notificationsOff))
            }
        }
    }

    private func toggle(_ row: NotificationsPage.Row, on: Bool) {
        withAnimation(reduceMotion ? nil : PassMotion.easeOut(0.16)) {
            data.setNotifications(row.id, on: on, model) { error in
                toast?.failed(error, String(localized: .saveFailed))
            }
        }
    }
}
