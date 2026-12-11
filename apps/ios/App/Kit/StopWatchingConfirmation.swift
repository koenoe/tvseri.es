import SwiftUI

/// A Stop watching waiting for its yes: one series ("Stop watching The
/// Bear?") or several at once ("Stop 3 series?"). Every place that stops a
/// series asks through `stopWatchingConfirmation` (ACTION-AUDIT KT2: the
/// Remote's behaviour, DESIGN.md's Confirm row), never its own dialog.
struct StopWatchingRequest: Equatable, Sendable {
    let seriesIDs: [Int]
    /// The series' name when it's one; unused for several.
    let title: String

    static func series(_ id: Int, title: String) -> Self {
        Self(seriesIDs: [id], title: title)
    }

    static func several(_ ids: [Int]) -> Self {
        Self(seriesIDs: ids, title: "")
    }

    var question: String {
        seriesIDs.count == 1
            ? "Stop watching \(title.isEmpty ? "this series" : title)?"
            : "Stop \(seriesIDs.count) series?"
    }

    /// The destructive answer's words.
    var answer: String {
        seriesIDs.count == 1 ? "Stop watching" : "Stop \(seriesIDs.count) series"
    }
}

extension View {
    /// Asks before a Stop watching: the question as the dialog's title, the
    /// destructive answer and Cancel. Attach it to the control that asks
    /// (or, for a context menu's key, to the view the menu is on: a dialog
    /// declared inside a menu never presents), set `request` to ask.
    func stopWatchingConfirmation(
        _ request: Binding<StopWatchingRequest?>,
        perform: @escaping (StopWatchingRequest) -> Void
    ) -> some View {
        modifier(StopWatchingConfirmationModifier(request: request, perform: perform))
    }
}

private struct StopWatchingConfirmationModifier: ViewModifier {
    @Binding var request: StopWatchingRequest?
    let perform: (StopWatchingRequest) -> Void
    /// The question while the dialog fades out (`request` is nil by then).
    @State private var question = ""

    func body(content: Content) -> some View {
        content
            .onChange(of: request) { _, next in
                if let next { question = next.question }
            }
            .confirmationDialog(Text(verbatim: request?.question ?? question), item: $request, titleVisibility: .visible) { request in
                Button(request.answer, role: .destructive) { perform(request) }
                Button("Cancel", role: .cancel) {}
            }
    }
}
