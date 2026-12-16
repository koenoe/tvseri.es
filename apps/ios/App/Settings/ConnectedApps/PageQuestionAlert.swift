import SwiftUI

extension View {
    /// The sign-in page's own alert, confirm or prompt, as the system's
    /// alert over it. Every way out answers the page exactly once.
    func pageQuestion(_ web: ConnectionWebPage?) -> some View {
        modifier(PageQuestionAlert(web: web))
    }
}

private struct PageQuestionAlert: ViewModifier {
    let web: ConnectionWebPage?

    @State private var typed = ""

    func body(content: Content) -> some View {
        let question = web?.question
        content
            .alert(Text(verbatim: question?.message ?? ""), isPresented: shown, presenting: question) { question in
                if case .prompt = question.kind {
                    TextField(text: $typed) { Text(verbatim: "") }
                }
                switch question.kind {
                case .alert:
                    Button(role: .confirm) { answer(question, .ok(nil)) }
                case .confirm:
                    Button(role: .cancel) { answer(question, .cancel) }
                    Button(role: .confirm) { answer(question, .ok(nil)) }
                case .prompt:
                    Button(role: .cancel) { answer(question, .cancel) }
                    Button(role: .confirm) { answer(question, .ok(typed)) }
                }
            }
            .onChange(of: question?.id) { _, _ in
                if case let .prompt(filled) = question?.kind { typed = filled ?? "" }
            }
    }

    /// Shown while the page waits; dismissed by the system, it is Cancel.
    private var shown: Binding<Bool> {
        Binding {
            web?.question != nil
        } set: { isShown in
            guard !isShown, let question = web?.question else { return }
            answer(question, .cancel)
        }
    }

    private func answer(_ question: PageQuestion, _ answer: PageQuestion.Answer) {
        question.answer(answer)
        web?.answered(question)
    }
}
