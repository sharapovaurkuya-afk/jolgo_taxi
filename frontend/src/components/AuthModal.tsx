
import { useState } from 'react';

import {
  X,
  UserRound,
  Phone,
  LockKeyhole,
  CarFront,
  Palette,
  Hash,
} from 'lucide-react';

import {
  login,
  register,
  type AuthResponse,
} from '../services/api';

type UserRole = 'PASSENGER' | 'DRIVER';

type Props = {
  onClose: () => void;
  onSuccess: (user: AuthResponse) => void;
};

function AuthModal({ onClose, onSuccess }: Props) {
  const [isRegister, setIsRegister] = useState(false);

  // Данные пользователя
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+996');
  const [password, setPassword] = useState('');

  // Роль пользователя
  const [role, setRole] = useState<UserRole>('PASSENGER');

  // Данные автомобиля
  const [carModel, setCarModel] = useState('');
  const [carColor, setCarColor] = useState('');
  const [carNumber, setCarNumber] = useState('');

  // Состояния формы
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // ========================================
  // ОТПРАВКА ФОРМЫ
  // ========================================

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError('');
    setLoading(true);

    try {
      if (isRegister) {
        // Регистрация
        await register({
          fullName,
          phone,
          password,
          role,

          // Данные автомобиля передаём только водителю
          ...(role === 'DRIVER'
            ? {
                carModel: carModel.trim(),
                carColor: carColor.trim(),
                carNumber: carNumber.trim().toUpperCase(),
              }
            : {}),
        });
      }

      // После регистрации выполняем вход
      const user = await login({
        phone,
        password,
      });

      onSuccess(user);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Не удалось выполнить запрос. Попробуйте ещё раз.'
      );
    } finally {
      setLoading(false);
    }
  }

  // ========================================
  // ВЫБОР РОЛИ
  // ========================================

  function handleRoleChange(newRole: UserRole) {
    setRole(newRole);
    setError('');

    if (newRole === 'PASSENGER') {
      setCarModel('');
      setCarColor('');
      setCarNumber('');
    }
  }

  // ========================================
  // JSX
  // ========================================

  return (
    <div
      className="auth-overlay"
      onClick={onClose}
    >
      <div
        className="auth-modal"
        onClick={(event) => event.stopPropagation()}
      >

        {/* КНОПКА ЗАКРЫТИЯ */}

        <button
          className="auth-close"
          type="button"
          onClick={onClose}
          aria-label="Закрыть"
        >
          <X size={21} />
        </button>

        {/* ЛОГОТИП */}

        <div className="auth-logo">
          <div className="auth-logo-icon">J</div>

          <span>
            JolGo <b>TAXI</b>
          </span>
        </div>

        {/* ЗАГОЛОВОК */}

        <div className="auth-heading">

          <div className="auth-car-icon">
            <CarFront size={25} />
          </div>

          <h2>
            {isRegister
              ? 'Создать аккаунт'
              : 'С возвращением!'}
          </h2>

          <p>
            {isRegister
              ? 'Зарегистрируйтесь в JolGo Taxi'
              : 'Войдите в свой аккаунт JolGo Taxi'}
          </p>

        </div>

        {/* ФОРМА */}

        <form
          onSubmit={handleSubmit}
          className="auth-form"
        >

          {/* ДАННЫЕ ПРИ РЕГИСТРАЦИИ */}

          {isRegister && (
            <>

              {/* ИМЯ */}

              <label className="auth-field">

                <span>Ваше имя</span>

                <div>
                  <UserRound size={18} />

                  <input
                    type="text"
                    placeholder="Например, Айдана Токтосунова"
                    value={fullName}
                    onChange={(event) =>
                      setFullName(event.target.value)
                    }
                    required
                  />
                </div>

              </label>

              {/* ВЫБОР РОЛИ */}

              <div className="auth-field">

                <span>Кем вы хотите быть?</span>

                <div className="role-options">

                  <button
                    type="button"
                    className={`role-option ${
                      role === 'PASSENGER'
                        ? 'role-option-active'
                        : ''
                    }`}
                    onClick={() =>
                      handleRoleChange('PASSENGER')
                    }
                  >
                    <UserRound size={21} />

                    <span>Пассажир</span>

                    <small>
                      Заказывать такси
                    </small>
                  </button>

                  <button
                    type="button"
                    className={`role-option ${
                      role === 'DRIVER'
                        ? 'role-option-active'
                        : ''
                    }`}
                    onClick={() =>
                      handleRoleChange('DRIVER')
                    }
                  >
                    <CarFront size={21} />

                    <span>Водитель</span>

                    <small>
                      Принимать заказы
                    </small>
                  </button>

                </div>

              </div>

              {/* ДАННЫЕ АВТОМОБИЛЯ */}

              {role === 'DRIVER' && (

                <div className="driver-car-fields">

                  <div className="driver-car-heading">

                    <CarFront size={21} />

                    <div>
                      <strong>
                        Информация об автомобиле
                      </strong>

                      <small>
                        Заполните данные вашей машины
                      </small>
                    </div>

                  </div>

                  {/* МАРКА И МОДЕЛЬ */}

                  <label className="auth-field">

                    <span>Марка и модель автомобиля</span>

                    <div>
                      <CarFront size={18} />

                      <input
                        type="text"
                        placeholder="Например, Toyota Camry"
                        value={carModel}
                        onChange={(event) =>
                          setCarModel(event.target.value)
                        }
                        maxLength={100}
                        required={role === 'DRIVER'}
                      />
                    </div>

                  </label>

                  {/* ЦВЕТ */}

                  <label className="auth-field">

                    <span>Цвет автомобиля</span>

                    <div>
                      <Palette size={18} />

                      <input
                        type="text"
                        placeholder="Например, Белый"
                        value={carColor}
                        onChange={(event) =>
                          setCarColor(event.target.value)
                        }
                        maxLength={50}
                        required={role === 'DRIVER'}
                      />
                    </div>

                  </label>

                  {/* ГОСНОМЕР */}

                  <label className="auth-field">

                    <span>Государственный номер</span>

                    <div>
                      <Hash size={18} />

                      <input
                        type="text"
                        placeholder="Например, 01KG123ABC"
                        value={carNumber}
                        onChange={(event) =>
                          setCarNumber(
                            event.target.value
                              .toUpperCase()
                              .slice(0, 20)
                          )
                        }
                        maxLength={20}
                        required={role === 'DRIVER'}
                      />
                    </div>

                  </label>

                </div>

              )}

            </>
          )}

          {/* ТЕЛЕФОН */}

          <label className="auth-field">

            <span>Номер телефона</span>

            <div>
              <Phone size={18} />

              <input
                type="tel"
                placeholder="+996700000000"
                value={phone}
                onChange={(event) =>
                  setPhone(event.target.value)
                }
                required
              />
            </div>

          </label>

          {/* ПАРОЛЬ */}

          <label className="auth-field">

            <span>Пароль</span>

            <div>
              <LockKeyhole size={18} />

              <input
                type="password"
                placeholder="Минимум 6 символов"
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                minLength={6}
                required
              />
            </div>

          </label>

          {/* ОШИБКА */}

          {error && (
            <div className="auth-error">
              {error}
            </div>
          )}

          {/* КНОПКА */}

          <button
            className="auth-submit"
            type="submit"
            disabled={loading}
          >
            {loading
              ? 'Подождите...'
              : isRegister
                ? 'Зарегистрироваться'
                : 'Войти'}
          </button>

        </form>

        {/* ПЕРЕКЛЮЧЕНИЕ ВХОДА И РЕГИСТРАЦИИ */}

        <div className="auth-switch">

          {isRegister
            ? 'Уже есть аккаунт?'
            : 'Ещё нет аккаунта?'}

          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister);
              setError('');
            }}
          >
            {isRegister ? 'Войти' : 'Регистрация'}
          </button>

        </div>

        {/* ЗАЩИТА ДАННЫХ */}

        <p className="auth-security">
          <LockKeyhole size={14} />
          Ваши данные защищены
        </p>

      </div>
    </div>
  );
}

export default AuthModal;
