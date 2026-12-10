import Artwork
import AuthenticationServices
import Core
import SwiftUI

/// The record row (`RecordStub.tsx`, the board's pill): the eye in a 44 pt
/// glass circle (pure white ring + filled eye when watched), watch status
/// ("Not watched yet" or "Watched yesterday"), "Next up", "Add a date" /
/// "Change date" (opens `InlineDatePanel`), and "See full history".
struct EpisodeRecordRow: View {
    let episode: Episode
    /// White/8 in the column open wide; a solid mix of the ground when it
    /// floats over the credits closed.
    let fill: Color
    var groundColor: Color = Color(white: 0.14)
    var startWithDatePicker = false
    @Binding var showingDatePanel: Bool
    var onToggleWatch: (() -> Void)? = nil
    var onSetDate: ((DatePick) -> Void)? = nil
    var onToggleSkip: (() -> Void)? = nil
    var onSeeHistory: (() -> Void)? = nil
    var busy = false

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.pose) private var pose
    /// The app's day (`DayClock`), so the words move on at UTC midnight.
    @Environment(\.today) private var today
    @State private var markTapTick = 0

    var body: some View {
        let signedIn = model.phase == .signedIn
        let watched = signedIn && episode.mark.isWatched
        let skipped = signedIn && episode.mark == .skipped
        let recordLine: String = {
            guard signedIn, let record = episode.record else {
                return String(localized: .episodeNotWatchedYet)
            }
            if watched, (episode.mark == .undated || record.at == nil) {
                return "Watched · don’t remember when"
            }
            let base = record.text(now: today)
            if pose == .wide, let at = record.at {
                return "\(base) · \(Self.timeString(fromMs: at))"
            }
            return base
        }()
        let shape = RoundedRectangle(cornerRadius: showingDatePanel ? 20 : 34)

        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: Spacing.s12) {
                Button {
                    if signedIn {
                        markTapTick += 1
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
                            .strokeBorder(.white, lineWidth: 2)
                            .frame(width: 44, height: 44)
                            .allowsHitTesting(false)
                    }
                }
                .disabled(busy || episode.mark == .unaired)
                .sensoryFeedback(.success, trigger: markTapTick)
                .accessibilityLabel(watched ? Text("Unmark \(episode.code)") : Text(.episodeMarkWatched(episode.code)))

                VStack(alignment: .leading, spacing: 2) {
                    HStack(spacing: Spacing.s6) {
                        if watched, let source = episode.record?.source {
                            sourceBadge(source)
                        }
                        Text(recordLine)
                            .kitFont(.bodySm, weight: .semibold)
                            .foregroundStyle(.white)
                            .lineLimit(1)
                    }
                    HStack(spacing: Spacing.s6) {
                        let subLabel: String? = if watched {
                            nil
                        } else if let sub = episode.sub, !sub.isEmpty {
                            sub
                        } else if pose == .wide && !episode.airDateText.isEmpty {
                            episode.mark == .unaired ? "Airs \(episode.airDateText)" : "Aired \(episode.airDateText)"
                        } else {
                            nil
                        }
                        let showSub = pose != .closed && subLabel != nil
                        if showSub, let subLabel {
                            Text(subLabel)
                                .kitFont(.meta)
                                .foregroundStyle(.white.opacity(0.6))
                        }
                        if episode.mark != .unaired {
                            if showSub {
                                separatorDot
                            }
                            link(
                                (watched || skipped) ? "Change date" : String(localized: .episodeAddDate),
                                emphasised: true
                            ) {
                                if signedIn {
                                    withAnimation(.snappy(duration: 0.25)) {
                                        showingDatePanel.toggle()
                                    }
                                } else {
                                    signIn()
                                }
                            }
                        }
                        if showSub || episode.mark != .unaired {
                            separatorDot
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

            // Inline date panel (DESIGN.md §Date panel: expands inline inside its
            // host row, never a sheet over a sheet).
            if showingDatePanel {
                let sub = episode.title.isEmpty
                    ? "\(episode.code) · \(recordLine)"
                    : "\(episode.code) · \(episode.title) · \(recordLine)"
                ScrollView {
                    InlineDatePanel(
                        title: "When did you watch \(MarkChip.episodeLabel(episode.episodeNumber))?",
                        subtitle: sub,
                        airDate: episode.airDate.isEmpty ? nil : episode.airDate,
                        airDateText: episode.airDateText.isEmpty ? nil : episode.airDateText,
                        isWatched: watched,
                        isSkipped: skipped,
                        allowSkip: true,
                        activeChoice: episode.record?.activeDateChoice(
                            mark: episode.mark,
                            airDate: episode.airDate.isEmpty ? nil : episode.airDate
                        ) ?? (skipped ? .skipped : nil),
                        initialDate: episode.record?.at.map { Date(timeIntervalSince1970: $0 / 1000) },
                        onPickWhen: { when in
                            withAnimation(.snappy(duration: 0.22)) { showingDatePanel = false }
                            onSetDate?(when)
                        },
                        onToggleSkip: {
                            withAnimation(.snappy(duration: 0.22)) { showingDatePanel = false }
                            onToggleSkip?()
                        },
                        onUnmark: {
                            withAnimation(.snappy(duration: 0.22)) { showingDatePanel = false }
                            if skipped {
                                onToggleSkip?()
                            } else {
                                onToggleWatch?()
                            }
                        },
                        onCancel: {
                            withAnimation(.snappy(duration: 0.22)) { showingDatePanel = false }
                        }
                    )
                }
                .scrollIndicators(.hidden)
                .frame(maxHeight: pose == .wide ? 380 : 340)
                .transition(.opacity)
            }
        }
        .padding(.vertical, Spacing.s12)
        .padding(.leading, Spacing.s12)
        .padding(.trailing, Spacing.s16)
        .background(fill, in: shape)
        .disabled(model.isSigningIn)
        .onAppear {
            if startWithDatePicker && episode.mark != .unaired && signedIn {
                showingDatePanel = true
            }
        }
    }

    private static let wideTimeFormatter: DateFormatter = {
        let fmt = DateFormatter()
        fmt.locale = Locale(identifier: "en_US_POSIX")
        fmt.dateFormat = "HH:mm"
        return fmt
    }()

    private static func timeString(fromMs ms: Double) -> String {
        wideTimeFormatter.string(from: Date(timeIntervalSince1970: ms / 1000))
    }

    private var separatorDot: some View {
        Text(verbatim: "·")
            .kitFont(.meta)
            .foregroundStyle(.white.opacity(0.4))
            .accessibilityHidden(true)
    }

    private func link(_ title: String, emphasised: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .kitFont(.meta, weight: emphasised ? .medium : nil)
                .foregroundStyle(.white.opacity(emphasised ? 1 : 0.6))
                .frame(minWidth: 44, minHeight: 44, alignment: .leading)
                .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .padding(.vertical, -Spacing.s12)
    }

    private func sourceBadge(_ source: WatchRecord.Source) -> some View {
        HStack(spacing: Spacing.s4) {
            if let logo = source.logo, !logo.isEmpty {
                LogoMark(url: logo, slot: .icon) {
                    Color.white.opacity(0.12)
                }
                .frame(width: 16, height: 16)
                .clipShape(.rect(cornerRadius: 4))
            } else {
                Image(systemName: "doc.text")
                    .font(.system(size: 11, weight: .medium))
                    .foregroundStyle(.white.opacity(0.75))
            }
            if pose != .closed {
                Text(source.label)
                    .kitFont(.caption, weight: .medium)
                    .foregroundStyle(.white.opacity(0.75))
                    .lineLimit(1)
            }
        }
        .padding(.horizontal, pose == .closed ? Spacing.s4 : Spacing.s6)
        .frame(height: 20)
        .background(.white.opacity(0.1), in: .capsule)
        .accessibilityLabel(source.label)
    }

    private func signIn() {
        Task { await model.signIn(with: webAuthenticationSession) }
    }
}
