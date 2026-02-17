import { Button, Modal, Result } from 'antd'
import { FC } from 'react'

type Props = {
  onAuthorize: () => void
}

export const GoogleAuthModal: FC<Props> = ({ onAuthorize }) => {
  return (
    <Modal footer={null} open closeIcon={null}>
      <Result
        status="warning"
        title="Приложение не авторизовано в Google Drive"
        subTitle="Необходимо пройти авторизацию в Google"
        extra={
          <Button type="primary" onClick={onAuthorize}>
            Авторизоваться
          </Button>
        }
      />
    </Modal>
  )
}
