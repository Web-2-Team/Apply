const createError = require('http-errors');
//====객체 불러오기====
const express = require('express');
const authrouter = require('./routes/auth-router.js');

const path = require('path');
const cookieParser = require('cookie-parser');
const logger = require('morgan');
const cors = require("cors");
const bodyParser = require("body-parser");
const db = require("./config/mysql.js");

//===객체 선언===
const app = express();
const conn = db.init();

// view engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

app.set("port", process.env.DB_PORT)
app.set("host", process.env.DB_HOST)

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({extended: false}));

// 다른 오리진에서 개발할 때는 지정한 웹 주소 또는 로컬 개발 환경에 세션 쿠키를 허용한다.
const allowedOrigins = [
  process.env.WEB_ORIGIN,
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
].filter(Boolean);

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
}));

app.use(logger('dev'));

//===JSON 접근 설정===
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

//===라우터 등록===
app.use('/auth', authrouter);

app.use('/project', require("./routes/project"))
app.use('/user', require("./routes/user"))

// catch 404 and forward to error handler
app.use(function(req, res, next) {
  next(createError(404));
});

// error handler
app.use(function(err, req, res, next) {
  const status = err.status || 500;
  if (status === 404) {
    return res.status(404).json({ message: `${req.method} ${req.originalUrl} 경로가 없습니다.` });
  }
  console.error(err);
  return res.status(status).json({ message: status >= 500 ? '서버 오류' : err.message });
});

module.exports = app;
