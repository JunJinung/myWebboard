//환경변수 불러오기
require('dotenv').config();

//express 모듈
const express = require('express');
//path 모듈
const path = require('path');
const multer = require('multer');

//crypto 모듈
const crypto = require('crypto');

//서버 생성
const app = express();
//포트 설정
const PORT = Number(process.env.PORT) || 3000;


//뷰 엔진 설정
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

//정적 파일 서비스
app.use(express. static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

//바디파서
app.use(express.json()); //application/json 파싱
app.use(express. urlencoded({extended:true})); //application/ x-www-form-urlencoded 파싱

// 세션 설정
const session = require('express-session');
app.use(session({
    secret: crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: true,
    cookie: {
        maxAge: 1000*60*60*24
    } 
}));


// 메인 페이지 라우팅
app.get('/', (req, res) => {
    // 로그인 여부 확인
    if (!req.session.userid) {
        return res.redirect('/users/login');
    }

    // 로그인 상태라면 게시판 목록으로 이동
    return res.redirect('/board/list');
});


//라우터 미들웨어 등록
app.use('/users', require('./routes/userRoutes'));
app.use('/board', require('./routes/boardRoutes'));
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).send('사진은 5MB 이하만 업로드할 수 있습니다.');
    }
    return res.status(400).send(err.message);
});

//서버 실행
app.listen(PORT, '0.0.0.0', ()=> {
    console.log(`server is running on port:${PORT}`);
});