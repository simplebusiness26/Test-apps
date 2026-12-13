// A temporary role label, never saved as an inhabitant's chosen name.
export function pendingName(person, peer) {
  const key = (x) =>
    x
      ?.normalize('NFKD')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]/gu, '')
  return (
    !person.name ||
    (key(person.name) === key(peer?.name) &&
      (person.born > peer.born ||
        (person.born === peer.born && person.slot === 2)))
  )
}
export function displayFounder(person, peer) {
  return pendingName(person, peer) ? 'New founder' : person.name
}
