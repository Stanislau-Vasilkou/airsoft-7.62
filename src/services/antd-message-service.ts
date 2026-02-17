import { App } from 'antd'
import { MessageInstance } from 'antd/es/message/interface'

let messageApi: MessageInstance

const MessageApiProvider = () => {
  const staticApi = App.useApp()
  // eslint-disable-next-line react-hooks/globals
  messageApi = staticApi.message
  return null
}

export { MessageApiProvider, messageApi }
