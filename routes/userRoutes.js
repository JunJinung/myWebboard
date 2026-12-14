// express module 불러오기
const express = require('express');
// 라우터 생성
const router = express.Router();
// 라우팅 설정
router.route('/reg')
.get((req,res)=>{
    res.render('register');
})
.post(async(req,res)=>{
    // post data 얻기
    const {userid, passwd, name, email} = req.body;
    if( !userid || !passwd || !name || !email ) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    } 
    // mysql 모듈 불러오기
    const dbConn = require('../db/dbConnect');
    // 아이디 중복 여부 확인
    try{
        let sql = `select * from user where userid='${userid}'`;
        let [rows] = await dbConn.query(sql);
        if( rows.length > 0 ) {
            console.error('중복 아이디');
            return res.render('register_res', {error: true, msg: '이미 사용중인 아이디 입니다.'});
        }
    } catch(err) {
        console.error('쿼리 실행 오류:', err);
        return res.status(400).send('쿼리 실행 오류');
    }
    // 사용자 추가
    try{
        let sql = `insert into user values('${userid}', password('${passwd}'),'${name}','${email}',now())`;
        let [results] = await dbConn.query(sql);
        console.log('사용자 등록 성공:', results);
        return res.render('register_res', {error:false, name: name});
        } catch(err) {
        console.error('쿼리 실행 오류:', err);
        return res.status(400).send('쿼리 실행 오류');
    }

});
// 라우팅 설정
router.route('/login')
.get((req,res)=>{
    res.render('login');
})
.post(async(req,res)=>{
    // post data 얻기
    const {userid, passwd} = req.body;
    if( !userid || !passwd) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    } 
    // mysql 모듈 불러오기
    const dbConn = require('../db/dbConnect');
    //사용자 확인
    try{
        let sql = `select * from user where userid='${userid}'and passwd =password('${passwd}')`;
        let [rows] = await dbConn.query(sql);
        if( rows.length == 0 ) {
            console.error('로그인 오류');
            return res.render('login_res', {error: true, msg: '아이디 또는 비밀번호가 일치하지 않습니다.'});
        }
        console.log('사용자 로그인:', userid);
        let name = rows[0].name;
        //세션에 인증 정보 저장
        req.session.userid = userid;
        req.session.name = name;
        return res.redirect('/');
    } catch(err) {
        console.error('쿼리 실행 오류:', err);
        return res.status(400).send('쿼리 실행 오류');
    }
});

// 라우팅 설정
router.post('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error('로그아웃 오류:', err);
            return res.status(500).send('로그아웃 처리 중 오류가 발생했습니다.');
        }

        res.clearCookie('connect.sid');
        return res.redirect('/users/login');
    });
});

router.route('/info')
.get(async (req,res)=>{
    let userid = req.session.userid;
    let name = req.session.name;
    if (!userid || !name) {
        return res.redirect('/users/login');
    }
    const dbConn = require('../db/dbConnect');
    try {
        let sql = `
            select idx, title, reg_date, hit
            from board
            where userid = ?
            order by idx desc
        `;
        let [rows] = await dbConn.query(sql, [userid]);
        return res.render('info', {
            userid: userid,
            name: name,
            rows: rows
        });
    } catch(err) {
        console.error('마이페이지 조회 오류:', err);
        return res.status(400).send('마이페이지 조회 오류');
    }
});
module.exports = router;