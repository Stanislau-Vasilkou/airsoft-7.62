import { Typography } from 'antd'
import { FC } from 'react'

type Props = {
  value?: string
}

export const Text: FC<Props> = ({ value }) => {
  return <Typography>{value}</Typography>
}
