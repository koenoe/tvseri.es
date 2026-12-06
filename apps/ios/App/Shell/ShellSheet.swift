/// The one sheet the shell shows at a time (HIG Sheets: one overlay at a time).
enum ShellSheet: Hashable, Identifiable {
    case search, settings

    var id: Self { self }
}
