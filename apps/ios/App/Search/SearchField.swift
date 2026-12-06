import SwiftUI

/// The Search board's field, drawn in the panel when the bar is vertical
/// (closed, open wide), where the system's would run into the side bar:
/// 40 tall, r20, the system fill (rgb 118 118 128 / 12%), the magnifier, the
/// query in ink, the clear button; 16 inside the panel, a hairline under the
/// header. The keyboard stays dark, as the board says.
struct SearchField: View {
    @Binding var text: String
    @FocusState private var focused: Bool

    var body: some View {
        HStack(spacing: Spacing.s6) {
            Image(systemName: "magnifyingglass")
                .font(.system(size: 17))
                .foregroundStyle(Self.secondary)
                .accessibilityHidden(true)
            TextField(text: $text) {
                Text(.searchPrompt).foregroundStyle(Self.placeholder)
            }
            .font(.system(size: 17))
            .foregroundStyle(.black)
            .tint(Self.caret)
            .focused($focused)
            .submitLabel(.search)
            .autocorrectionDisabled()
            .textInputAutocapitalization(.never)
            if !text.isEmpty {
                Button {
                    text = ""
                    focused = true
                } label: {
                    Image(systemName: "xmark.circle.fill")
                        .font(.system(size: 17))
                        .foregroundStyle(Self.clear)
                        .frame(minWidth: 44, minHeight: 44)
                        .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(Text(.clearSearch))
            }
        }
        .padding(.horizontal, Spacing.s12)
        .frame(height: 40)
        .background(Self.fill, in: .capsule)
        // The keyboard follows the field's scheme: dark, as the board.
        .environment(\.colorScheme, .dark)
        .padding(.horizontal, Spacing.s16)
        .padding(.bottom, Spacing.s12)
        .frame(maxWidth: .infinity)
        // White up to the top edge only: the vertical bar's column keeps
        // the ground beside the header, as beside the body (Search board).
        .background(Color.white, ignoresSafeAreaEdges: .top)
        .overlay(alignment: .bottom) {
            Rectangle().fill(.black.opacity(0.1)).frame(height: 1)
        }
        .onAppear { focused = true }
    }

    private static let fill = Color(.sRGB, red: 118 / 255, green: 118 / 255, blue: 128 / 255).opacity(0.12)
    private static let secondary = Color(.sRGB, red: 60 / 255, green: 60 / 255, blue: 67 / 255).opacity(0.6)
    private static let placeholder = secondary
    private static let clear = Color(.sRGB, red: 60 / 255, green: 60 / 255, blue: 67 / 255).opacity(0.45)
    private static let caret = Color(.sRGB, red: 10 / 255, green: 132 / 255, blue: 1)
}
