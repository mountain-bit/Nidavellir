export interface ICustomTextStyle {
    id: string
    name: string
    color?: string
    backgroundColor?: string
    italic?: boolean
    bold?: boolean
    underline?: boolean
    border?: boolean
    fontFamily?: string
    fontSize?: string
    docxStyleName?: string
}

export interface IFontDefinition {
    name: string
    category?: string
    categoryKey?: string
    isCustom?: boolean
    googleFont?: boolean
}
