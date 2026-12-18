import { describe, expect, it } from 'vitest'

import { formatGraphql, tokenizeGraphql } from './graphql'

const QUERY = `query GetUser($id: ID!) { user(id: $id) { id name email createdAt } }`

const SDL = `type User implements Node { id: ID! name: String age: Int }`

describe('GraphQL', () => {
  it('tokenizes a query', () => {
    const tokens = tokenizeGraphql(QUERY)
    expect(tokens[0]).toEqual({ kind: 'name', value: 'query' })
    expect(tokens.some((token) => token.kind === 'punct' && token.value === '$')).toBe(true)
  })

  it('keeps comments out of the token stream as comments', () => {
    const tokens = tokenizeGraphql('# a note\nquery Q { a }')
    expect(tokens[0].kind).toBe('comment')
  })

  it('formats a query onto separate lines', () => {
    const result = formatGraphql(QUERY)
    expect(result.error).toBeNull()
    expect(result.text).toBe(
      ['query GetUser($id: ID!) {', '  user(id: $id) {', '    id', '    name', '    email', '    createdAt', '  }', '}'].join(
        '\n',
      ),
    )
  })

  it('counts what is in the document', () => {
    const result = formatGraphql(
      'query GetUser($id: ID!) { user(id: $id) { id name } } query Other { a }',
    )
    expect(result.stats.operations).toBe(2)
    expect(result.stats.operationNames).toEqual(['GetUser', 'Other'])
    expect(result.stats.variables).toEqual(['id'])
  })

  it('formats a schema definition', () => {
    const result = formatGraphql(SDL)
    expect(result.error).toBeNull()
    expect(result.text).toBe(
      ['type User implements Node {', '  id: ID!', '  name: String', '  age: Int', '}'].join('\n'),
    )
  })

  it('keeps an inline fragment on one line', () => {
    const result = formatGraphql('{ ... on User { id } }')
    expect(result.text).toBe(['{', '  ... on User {', '    id', '  }', '}'].join('\n'))
  })

  it('separates two definitions with a blank line', () => {
    const result = formatGraphql('type A { a: String } type B { b: String }')
    expect(result.text).toBe(['type A {', '  a: String', '}', '', 'type B {', '  b: String', '}'].join('\n'))
  })

  it('keeps extend with the definition it extends', () => {
    const result = formatGraphql('type A { a: String } extend type A { b: String }')
    expect(result.text).toContain('extend type A {')
    expect(result.text.split('\n').some((line) => line.trim() === 'extend type A {')).toBe(true)
  })

  it('formats an argument list on the field line', () => {
    const result = formatGraphql('{ user(id: 1, name: "x") { id } }')
    expect(result.text).toContain('user(id: 1, name: "x") {')
  })

  it('keeps a list value on one line', () => {
    const result = formatGraphql('{ f(ids: [1, 2, 3]) { id } }')
    expect(result.text).toContain('f(ids: [1, 2, 3]) {')
  })

  it('keeps an input object on one line', () => {
    const result = formatGraphql('{ f(input: {a: 1, b: 2}) { id } }')
    expect(result.text).toContain('f(input: {a: 1, b: 2}) {')
  })

  it('reports an unclosed bracket', () => {
    const result = formatGraphql('query Q { a ')
    expect(result.error).toContain('unclosed')
  })

  it('reports an empty document', () => {
    expect(formatGraphql('   ').error).toBe('The document is empty.')
  })

  it('keeps a comment on its own line', () => {
    const result = formatGraphql('# note\nquery Q { a }')
    expect(result.text.split('\n')[0]).toBe('# note')
  })
})
