import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput, ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Field, SubHead } from './shared'

/**
 * Schema.org structured data generator.
 *
 * Eight schema types with a sensible subset of fields each. The generated
 * JSON is validated by parsing it back, so a broken payload is reported
 * rather than silently emitted.
 */

type SchemaType =
  | 'Article'
  | 'Product'
  | 'FAQPage'
  | 'LocalBusiness'
  | 'Organization'
  | 'BreadcrumbList'
  | 'Recipe'
  | 'Event'

interface FieldDef {
  key: string
  label: string
  placeholder?: string
  hint?: string
  multiline?: boolean
}

interface TypeDef {
  fields: FieldDef[]
  /** Field keys that must be filled in for the schema to be meaningful. */
  required: string[]
}

const TYPE_DEFS: Record<SchemaType, TypeDef> = {
  Article: {
    required: ['headline'],
    fields: [
      { key: 'headline', label: 'Headline', placeholder: 'How to Choose the Right Running Shoes' },
      {
        key: 'description',
        label: 'Description',
        placeholder: 'A short summary of the article.',
        multiline: true,
      },
      { key: 'author', label: 'Author', placeholder: 'Alex Rivera' },
      { key: 'datePublished', label: 'Date published', placeholder: '2026-01-15' },
      { key: 'dateModified', label: 'Date modified', placeholder: '2026-02-01' },
      { key: 'image', label: 'Image URL', placeholder: 'https://example.com/img/hero.jpg' },
      { key: 'publisher', label: 'Publisher', placeholder: 'Trail Journal' },
      { key: 'publisherLogo', label: 'Publisher logo URL', placeholder: 'https://example.com/logo.png' },
    ],
  },
  Product: {
    required: ['name', 'price'],
    fields: [
      { key: 'name', label: 'Product name', placeholder: 'Trail Runner 3' },
      { key: 'description', label: 'Description', placeholder: 'Lightweight trail shoes.', multiline: true },
      { key: 'price', label: 'Price', placeholder: '129.00' },
      { key: 'currency', label: 'Currency', placeholder: 'USD' },
      {
        key: 'availability',
        label: 'Availability',
        placeholder: 'https://schema.org/InStock',
        hint: 'Use a schema.org availability URL.',
      },
      { key: 'sku', label: 'SKU', placeholder: 'TR3-42' },
      { key: 'brand', label: 'Brand', placeholder: 'North Trail' },
      { key: 'image', label: 'Image URL', placeholder: 'https://example.com/img/shoe.jpg' },
    ],
  },
  FAQPage: {
    required: ['questions'],
    fields: [
      {
        key: 'questions',
        label: 'Questions and answers',
        placeholder: 'How long does delivery take?|Two to three working days.',
        multiline: true,
        hint: 'One question per line, then | then the answer.',
      },
    ],
  },
  LocalBusiness: {
    required: ['name'],
    fields: [
      { key: 'name', label: 'Business name', placeholder: 'Trail Journal Shop' },
      { key: 'streetAddress', label: 'Street address', placeholder: '12 Mill Lane' },
      { key: 'addressLocality', label: 'City', placeholder: 'Bristol' },
      { key: 'addressRegion', label: 'Region', placeholder: 'Avon' },
      { key: 'postalCode', label: 'Postal code', placeholder: 'BS1 4TR' },
      { key: 'addressCountry', label: 'Country code', placeholder: 'GB' },
      { key: 'telephone', label: 'Telephone', placeholder: '+44 117 496 0233' },
      { key: 'url', label: 'Website', placeholder: 'https://example.com' },
      {
        key: 'priceRange',
        label: 'Price range',
        placeholder: '££',
      },
    ],
  },
  Organization: {
    required: ['name'],
    fields: [
      { key: 'name', label: 'Organisation name', placeholder: 'Trail Journal' },
      { key: 'url', label: 'Website', placeholder: 'https://example.com' },
      { key: 'logo', label: 'Logo URL', placeholder: 'https://example.com/logo.png' },
      { key: 'description', label: 'Description', placeholder: 'What the organisation does.', multiline: true },
      { key: 'email', label: 'Contact email', placeholder: 'hello@example.com' },
      { key: 'telephone', label: 'Telephone', placeholder: '+44 117 496 0233' },
      {
        key: 'sameAs',
        label: 'Social profiles',
        placeholder: 'https://twitter.com/example',
        multiline: true,
        hint: 'One URL per line.',
      },
    ],
  },
  BreadcrumbList: {
    required: ['items'],
    fields: [
      {
        key: 'items',
        label: 'Breadcrumb items',
        placeholder: 'Home|https://example.com',
        multiline: true,
        hint: 'One item per line: name then | then the URL.',
      },
    ],
  },
  Recipe: {
    required: ['name'],
    fields: [
      { key: 'name', label: 'Recipe name', placeholder: 'Weeknight tomato pasta' },
      { key: 'description', label: 'Description', placeholder: 'A 25-minute pasta dish.', multiline: true },
      {
        key: 'ingredients',
        label: 'Ingredients',
        placeholder: '400g pasta\n2 tbsp olive oil',
        multiline: true,
        hint: 'One ingredient per line.',
      },
      {
        key: 'instructions',
        label: 'Instructions',
        placeholder: 'Boil the pasta.\nAdd the sauce and toss.',
        multiline: true,
        hint: 'One step per line.',
      },
      { key: 'prepTime', label: 'Prep time', placeholder: 'PT5M' },
      { key: 'cookTime', label: 'Cook time', placeholder: 'PT20M' },
      { key: 'recipeYield', label: 'Yield', placeholder: '4 servings' },
      { key: 'image', label: 'Image URL', placeholder: 'https://example.com/img/pasta.jpg' },
    ],
  },
  Event: {
    required: ['name', 'startDate'],
    fields: [
      { key: 'name', label: 'Event name', placeholder: 'Bristol Trail Run' },
      { key: 'description', label: 'Description', placeholder: 'A 10k trail race.', multiline: true },
      { key: 'startDate', label: 'Start date', placeholder: '2026-04-12T09:00:00' },
      { key: 'endDate', label: 'End date', placeholder: '2026-04-12T13:00:00' },
      { key: 'locationName', label: 'Location name', placeholder: 'Ashton Court Estate' },
      { key: 'locationAddress', label: 'Location address', placeholder: 'Ashton Court, Bristol BS9 3QH' },
      { key: 'organizer', label: 'Organiser', placeholder: 'Trail Journal Events' },
      { key: 'eventStatus', label: 'Status', placeholder: 'https://schema.org/EventScheduled' },
    ],
  },
}

const TYPE_LIST = Object.keys(TYPE_DEFS) as SchemaType[]

function splitLines(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
}

function buildSchema(type: SchemaType, values: Record<string, string>): Record<string, unknown> {
  const v = (key: string) => (values[key] ?? '').trim()
  const base: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': type,
  }

  switch (type) {
    case 'Article': {
      if (v('headline')) base.headline = v('headline')
      if (v('description')) base.description = v('description')
      if (v('author')) {
        base.author = { '@type': 'Person', name: v('author') }
      }
      if (v('datePublished')) base.datePublished = v('datePublished')
      if (v('dateModified')) base.dateModified = v('dateModified')
      if (v('image')) base.image = v('image')
      if (v('publisher')) {
        base.publisher = {
          '@type': 'Organization',
          name: v('publisher'),
          ...(v('publisherLogo') ? { logo: v('publisherLogo') } : {}),
        }
      }
      break
    }
    case 'Product': {
      if (v('name')) base.name = v('name')
      if (v('description')) base.description = v('description')
      if (v('image')) base.image = v('image')
      if (v('sku')) base.sku = v('sku')
      if (v('brand')) base.brand = { '@type': 'Brand', name: v('brand') }
      if (v('price')) {
        const price = Number(v('price'))
        base.offers = {
          '@type': 'Offer',
          price: Number.isFinite(price) ? price : v('price'),
          ...(v('currency') ? { priceCurrency: v('currency') } : {}),
          ...(v('availability') ? { availability: v('availability') } : {}),
        }
      }
      break
    }
    case 'FAQPage': {
      const pairs = splitLines(v('questions')).map((line) => {
        const [question, ...rest] = line.split('|')
        const answer = rest.join('|').trim()
        return {
          '@type': 'Question',
          name: question.trim(),
          acceptedAnswer: { '@type': 'Answer', text: answer },
        }
      })
      base.mainEntity = pairs
      break
    }
    case 'LocalBusiness': {
      if (v('name')) base.name = v('name')
      if (v('url')) base.url = v('url')
      if (v('telephone')) base.telephone = v('telephone')
      if (v('priceRange')) base.priceRange = v('priceRange')
      if (v('streetAddress') || v('addressLocality')) {
        base.address = {
          '@type': 'PostalAddress',
          ...(v('streetAddress') ? { streetAddress: v('streetAddress') } : {}),
          ...(v('addressLocality') ? { addressLocality: v('addressLocality') } : {}),
          ...(v('addressRegion') ? { addressRegion: v('addressRegion') } : {}),
          ...(v('postalCode') ? { postalCode: v('postalCode') } : {}),
          ...(v('addressCountry') ? { addressCountry: v('addressCountry') } : {}),
        }
      }
      break
    }
    case 'Organization': {
      if (v('name')) base.name = v('name')
      if (v('url')) base.url = v('url')
      if (v('logo')) base.logo = v('logo')
      if (v('description')) base.description = v('description')
      if (v('email')) base.email = v('email')
      if (v('telephone')) base.telephone = v('telephone')
      const social = splitLines(v('sameAs'))
      if (social.length) base.sameAs = social
      break
    }
    case 'BreadcrumbList': {
      const items = splitLines(v('items')).map((line, index) => {
        const [name, ...rest] = line.split('|')
        const url = rest.join('|').trim()
        return {
          '@type': 'ListItem',
          position: index + 1,
          name: name.trim(),
          ...(url ? { item: url } : {}),
        }
      })
      base.itemListElement = items
      break
    }
    case 'Recipe': {
      if (v('name')) base.name = v('name')
      if (v('description')) base.description = v('description')
      if (v('image')) base.image = v('image')
      if (v('prepTime')) base.prepTime = v('prepTime')
      if (v('cookTime')) base.cookTime = v('cookTime')
      if (v('recipeYield')) base.recipeYield = v('recipeYield')
      const ingredients = splitLines(v('ingredients'))
      if (ingredients.length) base.recipeIngredient = ingredients
      const steps = splitLines(v('instructions'))
      if (steps.length) {
        base.recipeInstructions = steps.map((text, index) => ({
          '@type': 'HowToStep',
          position: index + 1,
          text,
        }))
      }
      break
    }
    case 'Event': {
      if (v('name')) base.name = v('name')
      if (v('description')) base.description = v('description')
      if (v('startDate')) base.startDate = v('startDate')
      if (v('endDate')) base.endDate = v('endDate')
      if (v('eventStatus')) base.eventStatus = v('eventStatus')
      if (v('organizer')) {
        base.organizer = { '@type': 'Organization', name: v('organizer') }
      }
      if (v('locationName') || v('locationAddress')) {
        base.location = {
          '@type': 'Place',
          ...(v('locationName') ? { name: v('locationName') } : {}),
          ...(v('locationAddress') ? { address: v('locationAddress') } : {}),
        }
      }
      break
    }
  }

  return base
}

export default function SchemaMarkupTool(_props: ToolComponentProps) {
  const id = useId()
  const [type, setType] = useState<SchemaType>('Article')
  const [values, setValues] = useState<Record<string, string>>({
    headline: 'How to Choose the Right Running Shoes',
    description: 'A practical guide to picking running shoes that fit your gait and budget.',
    author: 'Alex Rivera',
    datePublished: '2026-01-15',
    image: 'https://example.com/img/hero.jpg',
  })

  const def = TYPE_DEFS[type]

  const setValue = (key: string, value: string) =>
    setValues((prev) => ({ ...prev, [key]: value }))

  const schema = useMemo(() => buildSchema(type, values), [type, values])

  const json = useMemo(() => JSON.stringify(schema, null, 2), [schema])

  const parseCheck = useMemo(() => {
    try {
      JSON.parse(json)
      return { ok: true as const, message: '' }
    } catch (error) {
      return {
        ok: false as const,
        message: error instanceof Error ? error.message : 'The generated JSON could not be parsed.',
      }
    }
  }, [json])

  const script = useMemo(
    () => `<script type="application/ld+json">\n${json}\n</script>`,
    [json],
  )

  const missing = useMemo(
    () => def.required.filter((key) => !(values[key] ?? '').trim()),
    [def.required, values],
  )

  const switchType = (next: SchemaType) => {
    setType(next)
    // Keep everything the user has already typed; just make sure the new
    // type's fields exist so the inputs are never uncontrolled.
    setValues((prev) => {
      const fresh: Record<string, string> = { ...prev }
      for (const field of TYPE_DEFS[next].fields) {
        if (fresh[field.key] === undefined) fresh[field.key] = ''
      }
      return fresh
    })
  }

  return (
    <ToolShell
      inputTitle="Schema fields"
      outputTitle="JSON-LD"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field label="Schema type" htmlFor={`${id}-type`}>
            <select
              id={`${id}-type`}
              className="select"
              value={type}
              onChange={(e) => switchType(e.target.value as SchemaType)}
            >
              {TYPE_LIST.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </Field>

          {def.fields.map((field) => (
            <Field
              key={field.key}
              label={field.label}
              htmlFor={`${id}-${field.key}`}
              hint={field.hint}
            >
              {field.multiline ? (
                <textarea
                  id={`${id}-${field.key}`}
                  className="textarea font-mono text-[13px]"
                  rows={4}
                  value={values[field.key] ?? ''}
                  placeholder={field.placeholder}
                  onChange={(e) => setValue(field.key, e.target.value)}
                  spellCheck={false}
                />
              ) : (
                <ToolInput
                  id={`${id}-${field.key}`}
                  value={values[field.key] ?? ''}
                  onChange={(v) => setValue(field.key, v)}
                  placeholder={field.placeholder}
                />
              )}
            </Field>
          ))}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                const fresh: Record<string, string> = {}
                for (const field of TYPE_DEFS[type].fields) fresh[field.key] = ''
                setValues(fresh)
              }}
            >
              Clear fields
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setType('Article')
                setValues({
                  headline: 'How to Choose the Right Running Shoes',
                  description: 'A practical guide to picking running shoes that fit your gait and budget.',
                  author: 'Alex Rivera',
                  datePublished: '2026-01-15',
                  image: 'https://example.com/img/hero.jpg',
                })
              }}
            >
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          {!parseCheck.ok && (
            <ErrorState
              title="Invalid JSON"
              message={`The generated structured data could not be parsed: ${parseCheck.message}`}
            />
          )}

          <StatRow>
            <StatBox label="Type" value={type} tone="yellow" />
            <StatBox label="Keys" value={Object.keys(schema).length} tone="blue" />
            <StatBox label="Size" value={`${json.length} ch`} tone="coral" />
            <StatBox
              label="Missing"
              value={missing.length}
              tone="mint"
              hint={missing.length ? missing.join(', ') : 'all required fields filled'}
            />
          </StatRow>

          {missing.length > 0 && (
            <p className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-sm">
              <strong>Heads up —</strong> these required fields are empty: {missing.join(', ')}. Google
              usually ignores structured data with missing required properties.
            </p>
          )}

          <SubHead>Pretty-printed JSON</SubHead>
          <pre className="output-area max-h-[360px] overflow-auto whitespace-pre-wrap break-words">
            {json}
          </pre>

          <SubHead>Ready to paste into your page</SubHead>
          <ToolOutput
            value={script}
            copyLabel="Copy JSON-LD"
            emptyMessage="Fill in the fields to generate structured data."
          />
          <DownloadButton
            value={json}
            filename="schema.json"
            mime="application/json;charset=utf-8"
            label="Download JSON"
            size="sm"
          />
        </>
      }
    />
  )
}
