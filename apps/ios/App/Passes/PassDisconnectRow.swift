import Core
import SwiftUI

/// Disconnect at a pass page's foot, a group of its own: the label in
/// danger over what it means; its confirmation asks before anything goes
struct PassDisconnectRow: View {
    let label: String
    let message: String
    let action: () -> Void

    var body: some View {
        Button(role: .destructive, action: action) {
            PassPageRow(title: label, line: message, titleColour: Color(.danger))
                .contentShape(.rect)
        }
        .buttonStyle(PassPress(scale: 0.98))
        .passGroup()
        .accessibilityLabel(Text(verbatim: label))
        .accessibilityHint(Text(verbatim: message))
    }
}
