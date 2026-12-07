import AuthenticationServices
import Core
import SwiftUI

/// "Seen The Bear before?" (`FirstTrackingPrompt` + `PromptCard` on web):
/// - Signed out: shown unless dismissed on this device; every answer opens
///   sign-in, Not now hides locally.
/// - Signed in: shown when `me.askFirstTracking == true`; embeds `CircleRow`
///   under a subtle `white/10` hairline when the member's circle has this
///   series (`YourCircleSlot variant="card"`). "Just starting" & "Not now"
///   save `firstTracking` prefs, "I'm up to…" opens `UpToSheet`, and
///   "Finished it all" asks when they finished and marks the whole series.
struct SeenBeforePrompt: View {
    let seriesID: Int
    let title: String
    let prompt: Series.Prompt
    var me: SeriesMe? = nil
    var onStarting: (() -> Void)? = nil
    var onUpTo: (() -> Void)? = nil
    var onFinished: ((ScopeMarkWhen) -> Void)? = nil
    var onNotNow: (() -> Void)? = nil
    var onOpenCircle: (() -> Void)? = nil

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.kitWide) private var kitWide
    @Environment(\.dynamicTypeSize) private var typeSize
    @AppStorage("promptDismissed") private var dismissed = ""
    @State private var askingFinishWhen = false
    @State private var pickingFinishDate = false
    @State private var finishDate = Date.now

    var body: some View {
        if shouldShow {
            VStack(alignment: .leading, spacing: 0) {
                if useWideRow {
                    wideCard
                } else {
                    phoneCard
                }
                if let me, !me.knownCircle.isEmpty, let onOpenCircle {
                    Rectangle()
                        .fill(.white.opacity(0.1))
                        .frame(height: 0.5)
                        .padding(.horizontal, useWideRow ? Spacing.s20 : Spacing.cardPad)
                    CircleRow(me: me, variant: .card, onOpenCircle: onOpenCircle)
                        .padding(.horizontal, useWideRow ? Spacing.s20 : Spacing.cardPad)
                        .padding(.vertical, Spacing.s8)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .panelGlass(in: Self.shape)
            .background { PromptCardEdge(shape: Self.shape) }
            .accessibilityElement(children: .contain)
            .accessibilityLabel(prompt.label)
            .transition(.opacity)
            .confirmationDialog(
                "When did you finish \(title)?",
                isPresented: $askingFinishWhen,
                titleVisibility: .visible
            ) {
                Button("Just now") { onFinished?(.now) }
                Button("I don't remember") { onFinished?(.unknown) }
                Button("Pick a date…") { pickingFinishDate = true }
                Button("Cancel", role: .cancel) {}
            }
            .sheet(isPresented: $pickingFinishDate) {
                NavigationStack {
                    DatePicker(
                        "Watched date",
                        selection: $finishDate,
                        in: ...Date.now,
                        displayedComponents: [.date]
                    )
                    .datePickerStyle(.graphical)
                    .padding()
                    .navigationTitle("When did you finish?")
                    .toolbarTitleDisplayMode(.inline)
                    .toolbar {
                        ToolbarItem(placement: .cancellationAction) {
                            Button("Cancel") { pickingFinishDate = false }
                        }
                        ToolbarItem(placement: .confirmationAction) {
                            Button("Save") {
                                pickingFinishDate = false
                                onFinished?(.date(Int64(finishDate.timeIntervalSince1970 * 1000)))
                            }
                        }
                    }
                }
                .presentationDetents([.medium])
            }
        }
    }

    private var shouldShow: Bool {
        if model.phase == .signedIn {
            return me?.askFirstTracking == true
        }
        return !isDismissed
    }

    private var useWideRow: Bool {
        kitWide && typeSize < .xxLarge
    }

    private var wideCard: some View {
        HStack(spacing: Spacing.s16) {
            PromptQuestion(question: prompt.question, title: title, weight: .semibold)
            HStack(spacing: Spacing.s8) {
                answers(wide: true)
            }
            .fixedSize()
            Spacer(minLength: 0)
            notNow(collapseHeight: false)
        }
        .padding(.vertical, Spacing.s12)
        .padding(.leading, Spacing.s20)
        .padding(.trailing, Spacing.s12)
    }

    private var phoneCard: some View {
        VStack(alignment: .leading, spacing: Self.rowGap) {
            if typeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: Spacing.s4) {
                    PromptQuestion(question: prompt.question, title: title, wraps: true)
                    notNow(collapseHeight: true).padding(.leading, -10)
                }
            } else {
                HStack(spacing: Spacing.s12) {
                    PromptQuestion(question: prompt.question, title: title)
                    Spacer(minLength: 0)
                    notNow(collapseHeight: true).padding(.trailing, -10)
                }
            }
            ViewThatFits(in: .horizontal) {
                EqualColumns(spacing: Self.answerGap) { answers(wide: false) }
                VStack(spacing: Spacing.s8) { answers(wide: false) }
            }
        }
        .padding(.top, Self.topInset)
        .padding([.horizontal, .bottom], Spacing.cardPad)
    }

    private static let topInset: CGFloat = 14
    private static let rowGap: CGFloat = 10
    private static let answerGap = Spacing.s6
    private static let shape = RoundedRectangle(cornerRadius: 16)

    @ViewBuilder private func answers(wide: Bool) -> some View {
        answer(prompt.starting, wide: wide) {
            if model.phase == .signedIn {
                onStarting?()
            } else {
                Task { await model.signIn(with: webAuthenticationSession) }
            }
        }
        answer(prompt.upTo, wide: wide) {
            if model.phase == .signedIn {
                onUpTo?()
            } else {
                Task { await model.signIn(with: webAuthenticationSession) }
            }
        }
        answer(prompt.finished, wide: wide) {
            if model.phase == .signedIn {
                askingFinishWhen = true
            } else {
                Task { await model.signIn(with: webAuthenticationSession) }
            }
        }
    }

    private func answer(_ title: String, wide: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
        }
        .buttonStyle(.filledCapsule(wide: wide))
        .disabled(model.isSigningIn)
    }

    private func notNow(collapseHeight: Bool) -> some View {
        Button {
            if model.phase == .signedIn {
                onNotNow?()
            } else {
                withAnimation(.snappy) { dismiss() }
            }
        } label: {
            Text(prompt.notNow)
                .kitFont(.bodySm, weight: .medium)
                .foregroundStyle(.white.opacity(0.6))
                .padding(.horizontal, 10)
                .frame(minHeight: 32)
                .padding(.vertical, 6)
                .contentShape(.rect)
                .padding(.vertical, collapseHeight ? -10 : -6)
        }
        .buttonStyle(.plain)
        .fixedSize()
    }

    private var isDismissed: Bool {
        dismissed.split(separator: ",").contains { Int($0) == seriesID }
    }

    private func dismiss() {
        guard !isDismissed else { return }
        dismissed = dismissed.isEmpty ? "\(seriesID)" : "\(dismissed),\(seriesID)"
    }
}
