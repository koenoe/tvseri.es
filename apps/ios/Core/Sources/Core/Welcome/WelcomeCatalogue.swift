/// What the welcome's suggestions are asked for (`GET
/// /api/app/welcome/suggestions`, public and kept by the CDN): the region
/// and the member's services. The CDN keys on the raw URL, so both are
/// spelt one way: the region upper case, the services in numeric order
/// once each.
public struct WelcomeCatalogue: Equatable, Hashable, Sendable {
    public let region: String
    public let services: [Int]

    public init(region: String, services: [Int]) {
        self.region = region.uppercased()
        self.services = Array(Set(services)).sorted()
    }

    /// `services` as the query carries it: "8,119,337"; nil for none.
    var servicesQuery: String? {
        services.isEmpty ? nil : services.map(String.init).joined(separator: ",")
    }
}
