extension Home {
    /// The sections Home draws for a viewer, in the page's order: signed in,
    /// their own plan (`/home/me`'s `sections`: rows without what they
    /// finished or watchlisted, refilled, claimed across rows, an emptied
    /// row left out); a row of it whose read failed is `/home`'s of that
    /// kind, when `/home` has one. Signed out, or before the viewer's plan
    /// decodes, `/home`'s.
    public func sections(for me: HomeMe?) -> [Section] {
        guard let own = me?.sections else { return sections }
        return own.map { section in
            guard section.failed, let shared = sections.first(where: { $0.kind == section.kind }) else {
                return section
            }
            return shared
        }
    }
}
