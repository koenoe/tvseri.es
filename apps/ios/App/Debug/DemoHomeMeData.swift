#if DEMO
/// The demo stack's signed-in Home: the contract's member, so the personal
/// rows (Continue watching, This week, In progress) draw in demo journeys and
/// UI tests as they do for a member. Without its own `sections`: Home keeps
/// the demo's (their art is bundled, and the UI tests press their tiles).
nonisolated enum DemoHomeMeData {
    static let member = DemoContract.answer("home-me/member") { $0["sections"] = nil }
}
#endif
