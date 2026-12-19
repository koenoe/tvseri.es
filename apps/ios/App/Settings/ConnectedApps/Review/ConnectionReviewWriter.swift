import Core

/// The review list's writes (the web's `useServiceReview`): a fix or Skip
/// closes its item at the tap (held unseen) and brings it back, with the
/// error, if the server refused; the server's answer then settles the
/// list (what closed, what it asks again in its own place) and says the
/// toast. A write that stopped part-way brings back what didn't close.
@MainActor
struct ConnectionReviewWriter {
    let service: String
    let model: AppModel
    let data: SettingsData
    let toast: ToastCenter?
    /// The page's error words ("couldn't reach …")
    let unreachable: String?

    func fix(_ item: ConnectionReview.Item, pick: ConnectionReview.Pick, label: String?) {
        write(item) { () throws(LoadError) in
            let reply = try await model.resolveReview(service, entries: item.entries, pick: pick, label: label)
            return (reply.closed, reply.open, reply.toast, reply.failed)
        }
    }

    func skip(_ item: ConnectionReview.Item) {
        write(item) { () throws(LoadError) in
            let reply = try await model.dismissReview(service, keys: item.entries.map(\.key), title: item.title)
            return (reply.closed, [], reply.toast, reply.failed)
        }
    }

    /// The item closes at the tap; the answer settles it, what it didn't
    /// close back where it was, what it asks again in its own place
    private func write(
        _ item: ConnectionReview.Item,
        _ send: @escaping () async throws(LoadError) -> (closed: [String], open: [ConnectionReview.Group], toast: String?, failed: String?)
    ) {
        guard data.connectionDetails[service]?.review != nil else { return }
        data.updateReview(service) { $0.closing(item) }
        data.startsWrite(service)
        Task {
            defer { data.endsWrite(service) }
            do throws(LoadError) {
                let reply = try await send()
                data.updateReview(service) { $0.settling(closed: reply.closed, open: reply.open, reopening: item.entries) }
                said(reply.toast, failed: reply.failed)
            } catch {
                data.updateReview(service) { $0.reopening(item) }
                failed(error)
            }
        }
    }

    /// After its confirm the group's items close at once, as one does; the
    /// answer counts off those not loaded too
    func skipAll(_ group: ConnectionReview.Group) {
        data.updateReview(service) { group.items.reduce($0) { $0.closing($1) } }
        data.startsWrite(service)
        Task {
            defer { data.endsWrite(service) }
            do throws(LoadError) {
                let reply = try await model.dismissAllReview(service, group: group.id)
                data.updateReview(service) { $0.skippingAll(group.id, closed: reply.closed) }
                toast?.show(reply.toast, isError: false)
            } catch {
                data.updateReview(service) { group.items.reduce($0) { $0.reopening($1) } }
                failed(error)
            }
        }
    }

    /// Show more: the next page, or with no cursor the first again (what a
    /// sync added since)
    func more() async {
        guard let review = data.connectionDetails[service]?.review else { return }
        do throws(LoadError) {
            let page = try await model.loadReviewPage(service, cursor: review.nextCursor)
            data.updateReview(service) { $0.adding(page) }
        } catch {
            failed(error)
        }
    }

    private func said(_ words: String?, failed: String?) {
        if let failed {
            toast?.show(failed, isError: true)
        } else if let words {
            toast?.show(words, isError: false)
        }
    }

    private func failed(_ error: LoadError) {
        if error.endedSession {
            toast?.showSignIn()
        } else if let unreachable {
            toast?.show(unreachable, isError: true)
        }
    }
}
