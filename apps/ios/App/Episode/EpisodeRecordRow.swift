import AuthenticationServices
import Core
import SwiftUI

/// The record row (`RecordStub.tsx`, the board's pill): the eye in a 44 pt
/// glass circle, watch status ("Not watched yet" or "Watched yesterday"),
/// "Next up", "Add a date" / "Change date", and "See full history".
/// Signed out every action asks to sign in; signed in each acts live against
/// `SeriesPage` with haptics and toasts.
struct EpisodeRecordRow: View {
    let episode: Episode
    /// White/8 in the column open wide; a solid mix of the ground when it
    /// floats over the credits closed.
    let fill: Color
    var onToggleWatch: (() -> Void)? = nil
    var onSetDate: ((MarkWhen) -> Void)? = nil
    var onSeeHistory: (() -> Void)? = nil
    var busy = false

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.pose) private var pose
    @State private var askingDate = false
    @State private var pickingCustomDate = false
    @State private var customDate = Date.now

    var body: some View {
        let signedIn = model.phase == .signedIn
        let watched = signedIn && (episode.mark == .watched || episode.mark == .undated)
        let recordLine: String = if signedIn, let record = episode.record {
            record.text(now: .now)
        } else {
            String(localized: .episodeNotWatchedYet)
        }

        HStack(spacing: Spacing.s12) {
            Button {
                if signedIn {
                    onToggleWatch?()
                } else {
                    signIn()
                }
            } label: {
                if busy {
                    ProgressView()
                        .controlSize(.small)
                        .tint(.white)
                } else {
                    GlyphIcon(systemName: watched ? "eye.fill" : "eye", fitting: Glyph.eye20.drawn(at: 20))
                        .foregroundStyle(watched ? .white : .white.opacity(0.6))
                }
            }
            .buttonStyle(.glassCircle(44))
            .overlay {
                if watched {
                    Circle()
                        .strokeBorder(.white, lineWidth: 1.5)
                        .frame(width: 44, height: 44)
                        .allowsHitTesting(false)
                }
            }
            .disabled(busy || episode.mark == .unaired)
            .sensoryFeedback(.success, trigger: watched)
            .accessibilityLabel(Text(.episodeMarkWatched(episode.code)))

            VStack(alignment: .leading, spacing: 0) {
                Text(recordLine)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                HStack(spacing: Spacing.s12) {
                    if pose != .closed, let sub = episode.sub {
                        Text(sub)
                            .kitFont(.meta)
                            .foregroundStyle(.white.opacity(0.6))
                    }
                    link(
                        watched ? "Change date" : String(localized: .episodeAddDate),
                        emphasised: true
                    ) {
                        if signedIn {
                            askingDate = true
                        } else {
                            signIn()
                        }
                    }
                    link(String(localized: .episodeSeeFullHistory), emphasised: false) {
                        if signedIn {
                            onSeeHistory?()
                        } else {
                            signIn()
                        }
                    }
                }
                .lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.vertical, Spacing.s12)
        .padding(.leading, Spacing.s12)
        .padding(.trailing, Spacing.s16)
        .background(fill, in: .capsule)
        .disabled(model.isSigningIn)
        .confirmationDialog(
            "\(episode.code) · \(episode.title)",
            isPresented: $askingDate,
            titleVisibility: .visible
        ) {
            Button("Just now") { onSetDate?(.now) }
            if !episode.airDateText.isEmpty {
                Button("On air date (\(episode.airDateText))") {
                    onSetDate?(.localRelease())
                }
            }
            Button("I don't remember") { onSetDate?(.unknown) }
            Button("Pick a date…") {
                if let at = episode.record?.at {
                    customDate = Date(timeIntervalSince1970: at / 1000)
                } else {
                    customDate = Date.now
                }
                pickingCustomDate = true
            }
            Button("Cancel", role: .cancel) {}
        }
        .sheet(isPresented: $pickingCustomDate) {
            NavigationStack {
                DatePicker(
                    "Watched date",
                    selection: $customDate,
                    in: ...Date.now,
                    displayedComponents: [.date]
                )
                .datePickerStyle(.graphical)
                .padding()
                .navigationTitle(episode.code)
                .toolbarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Cancel") { pickingCustomDate = false }
                    }
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Save") {
                            pickingCustomDate = false
                            onSetDate?(.date(Int64(customDate.timeIntervalSince1970 * 1000)))
                        }
                    }
                }
            }
            .presentationDetents([.medium])
        }
    }

    private func link(_ title: String, emphasised: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .underline(emphasised)
                .kitFont(.meta, weight: emphasised ? .medium : nil)
                .foregroundStyle(.white.opacity(emphasised ? 1 : 0.6))
                .padding(.vertical, Spacing.s12)
                .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .padding(.vertical, -Spacing.s12)
    }

    private func signIn() {
        Task { await model.signIn(with: webAuthenticationSession) }
    }
}
